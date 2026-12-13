<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Api\Admin\Concerns\PaginatesAdminLists;
use App\Http\Controllers\Controller;
use App\Http\Resources\AdminVendorApplicationResource;
use App\Models\FormDefinition;
use App\Models\FormSubmissionAnswer;
use App\Models\VendorApplication;
use App\Models\VendorApplicationEvent;
use App\Services\VendorApplicationStateMachine;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * The review console: read applications, decide on them, in bulk where possible.
 *
 * Reviewing 184 applications one page-load at a time is the workflow this
 * replaces, so bulk decisions are a first-class endpoint rather than a nicety.
 */
class AdminVendorApplicationController extends Controller
{
    use PaginatesAdminLists;

    public function __construct(
        protected VendorApplicationStateMachine $machine,
    ) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $query = VendorApplication::query()
            ->with(['event' => fn ($q) => $q->withListingData(), 'profile', 'requestedStallType' => fn ($q) => $q->withOccupancy(), 'assignedStallType' => fn ($q) => $q->withOccupancy()])
            ->latest();

        if ($eventId = $request->query('event_id')) {
            $query->where('event_id', $eventId);
        }

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        if ($stallTypeId = $request->query('stall_type_id')) {
            $query->where('assigned_stall_type_id', $stallTypeId);
        }

        if ($request->filled('is_returning')) {
            $query->where('is_returning', $request->boolean('is_returning'));
        }

        if ($category = $request->query('category')) {
            $query->whereHas('profile', fn ($q) => $q->where('category', $category));
        }

        // One box across business name, contact and email: the admin knows who
        // they are looking for, not which column that text landed in. Same
        // reasoning as AdminFormSubmissionController.
        if ($search = trim((string) $request->query('search'))) {
            $query->whereHas('profile', function ($q) use ($search) {
                $q->where('business_name', 'like', "%{$search}%")
                    ->orWhere('contact_name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%");
            });
        }

        return AdminVendorApplicationResource::collection(
            $query->paginate(self::PER_PAGE)
        );
    }

    public function show(VendorApplication $application): AdminVendorApplicationResource
    {
        return new AdminVendorApplicationResource($application->load([
            'event', 'profile.photos', 'requestedStallType', 'assignedStallType',
            'submission.answers.field.options', 'transitions.actor',
        ]));
    }

    /**
     * Move one application to a new state.
     *
     * ONE endpoint taking a target state, rather than /accept, /reject and
     * /waitlist. Separate verbs would put the transition rules in the routing
     * table; here they stay in the state machine where they can be enforced.
     */
    public function transition(Request $request, VendorApplication $application): AdminVendorApplicationResource
    {
        $data = $request->validate([
            'to' => ['required', Rule::in(VendorApplication::STATUSES)],
            'note' => ['nullable', 'string', 'max:2000'],
            'stall_type_id' => ['nullable', 'integer', 'exists:vendor_stall_types,id'],
            'fee_override_amount' => ['nullable', 'numeric', 'min:0'],
            'fee_note' => ['nullable', 'string', 'max:255'],
            'stall_number' => ['nullable', 'string', 'max:20'],
        ]);

        $application = $this->machine->transition(
            $application,
            $data['to'],
            $request->user(),
            VendorApplicationEvent::ACTOR_ADMIN,
            $data['note'] ?? null,
            array_filter([
                'stall_type_id' => $data['stall_type_id'] ?? null,
                'fee_override_amount' => $data['fee_override_amount'] ?? null,
                'fee_note' => $data['fee_note'] ?? null,
                'stall_number' => $data['stall_number'] ?? null,
            ], fn ($v) => $v !== null),
        );

        return new AdminVendorApplicationResource($application->load([
            'event', 'profile', 'assignedStallType', 'transitions.actor',
        ]));
    }

    /**
     * Decide on many applications at once.
     *
     * Each is transitioned independently and failures are reported per id rather
     * than aborting the batch: one application hitting a full tier must not
     * silently discard the other thirty-nine decisions the admin just made.
     */
    public function bulkTransition(Request $request): JsonResponse
    {
        $data = $request->validate([
            'ids' => ['required', 'array', 'min:1', 'max:200'],
            'ids.*' => ['integer', 'exists:vendor_applications,id'],
            'to' => ['required', Rule::in(VendorApplication::STATUSES)],
            'note' => ['nullable', 'string', 'max:2000'],
            'stall_type_id' => ['nullable', 'integer', 'exists:vendor_stall_types,id'],
        ]);

        $succeeded = [];
        $failed = [];

        foreach (VendorApplication::whereIn('id', $data['ids'])->get() as $application) {
            try {
                $this->machine->transition(
                    $application,
                    $data['to'],
                    $request->user(),
                    VendorApplicationEvent::ACTOR_ADMIN,
                    $data['note'] ?? null,
                    array_filter(['stall_type_id' => $data['stall_type_id'] ?? null]),
                );

                $succeeded[] = $application->id;
            } catch (ValidationException $e) {
                $failed[] = [
                    'id' => $application->id,
                    'message' => collect($e->errors())->flatten()->first(),
                ];
            }
        }

        return response()->json([
            'succeeded' => $succeeded,
            'failed' => $failed,
        ]);
    }

    /**
     * Fields an admin may edit without it being a status change.
     */
    public function update(Request $request, VendorApplication $application): AdminVendorApplicationResource
    {
        $data = $request->validate([
            'stall_number' => ['nullable', 'string', 'max:20'],
            'admin_notes' => ['nullable', 'string', 'max:5000'],
        ]);

        $application->update($data);

        return new AdminVendorApplicationResource(
            $application->load(['event', 'profile', 'assignedStallType'])
        );
    }

    /**
     * CSV of applications, with the per-edition answers spread across columns.
     *
     * Columns come from the form's current questions, so a question added today
     * appears in tomorrow's export with no code change — the same approach as
     * AdminFormSubmissionController::export.
     */
    public function export(Request $request): StreamedResponse
    {
        $query = VendorApplication::query()
            ->with(['event', 'profile', 'assignedStallType', 'submission.answers'])
            ->when($request->query('event_id'), fn ($q, $id) => $q->where('event_id', $id))
            ->when($request->query('status'), fn ($q, $s) => $q->where('status', $s))
            ->orderBy('id');

        $form = FormDefinition::where('key', FormDefinition::KEY_VENDOR_APPLICATION)->first();
        $fields = $form ? $form->orderedFields()->get() : collect();

        $headers = [
            'Applied', 'Event', 'Business', 'Contact', 'Email', 'Phone', 'Category',
            'Status', 'Returning', 'Stall type', 'Fee', 'Currency', 'Stall number',
            ...$fields->pluck('label')->all(),
        ];

        $filename = 'vendor-applications.csv';

        return response()->streamDownload(function () use ($query, $fields, $headers) {
            $out = fopen('php://output', 'w');
            fputcsv($out, $headers);

            $query->chunk(200, function ($applications) use ($fields, $out) {
                FormSubmissionAnswer::preloadUploads(
                    $applications->pluck('submission')->filter()->pluck('answers')->flatten()
                );

                foreach ($applications as $application) {
                    $bySlug = $application->submission?->answers->keyBy('field_slug');

                    $row = [
                        $application->created_at?->toDateTimeString(),
                        $application->event?->title,
                        $application->profile?->business_name,
                        $application->profile?->contact_name,
                        $application->profile?->email,
                        $application->profile?->phone,
                        $application->profile?->category,
                        $application->status,
                        $application->is_returning ? 'Yes' : 'No',
                        $application->assignedStallType?->name,
                        $application->effectiveFee(),
                        $application->fee_currency,
                        $application->stall_number,
                    ];

                    foreach ($fields as $field) {
                        $row[] = $bySlug?->get($field->slug)?->display() ?? '';
                    }

                    fputcsv($out, $row);
                }
            });

            fclose($out);
        }, $filename, [
            'Content-Type' => 'text/csv',
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
        ]);
    }
}
