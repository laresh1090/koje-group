<?php

namespace App\Http\Controllers\Api\Vendor;

use App\Http\Controllers\Controller;
use App\Http\Resources\VendorApplicationResource;
use App\Models\Event;
use App\Models\FormDefinition;
use App\Models\VendorApplication;
use App\Models\VendorApplicationEvent;
use App\Models\VendorProfile;
use App\Models\VendorStallType;
use App\Services\FormSubmissionHandler;
use App\Services\VendorApplicationStateMachine;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * A vendor's own applications, across every edition.
 *
 * The per-edition answers go through the same FormSubmissionHandler every other
 * form uses, so a question an admin adds appears here with no code change — and
 * there is one set of validation rules rather than two.
 */
class VendorApplicationController extends Controller
{
    public function __construct(
        protected VendorApplicationStateMachine $machine,
    ) {}

    /**
     * Every application this account has ever made. This IS the history view.
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $applications = VendorApplication::query()
            ->whereIn('vendor_profile_id', $this->profileIds($request))
            ->with(['event' => fn ($q) => $q->withListingData(), 'profile', 'requestedStallType' => fn ($q) => $q->withOccupancy(), 'assignedStallType' => fn ($q) => $q->withOccupancy()])
            ->latest()
            ->get();

        return VendorApplicationResource::collection($applications);
    }

    public function show(Request $request, VendorApplication $application): VendorApplicationResource
    {
        $this->authorize('view', $application);

        return new VendorApplicationResource($application->load([
            'event', 'profile', 'requestedStallType', 'assignedStallType',
            'submission.answers.field.options',
        ]));
    }

    /**
     * Apply to an edition.
     *
     * Creates the application and its form submission together: a half-made
     * application with no answers would show up in the admin console as a real
     * one, so both land or neither does.
     */
    public function store(Request $request, FormSubmissionHandler $handler): JsonResponse
    {
        $data = $request->validate([
            'event_id' => ['required', 'integer', 'exists:events,id'],
            'vendor_profile_id' => ['required', 'integer', 'exists:vendor_profiles,id'],
            'requested_stall_type_id' => ['nullable', 'integer', 'exists:vendor_stall_types,id'],
            'answers' => ['nullable', 'array'],
        ]);

        $profile = VendorProfile::findOrFail($data['vendor_profile_id']);
        $this->authorize('update', $profile);

        $event = Event::findOrFail($data['event_id']);

        if (! $event->acceptsVendorApplications()) {
            throw ValidationException::withMessages([
                'event_id' => ['Vendor applications are not open for this event.'],
            ]);
        }

        // One application per business per edition. Caught here so the vendor
        // gets a sentence rather than a unique-constraint 500.
        $existing = VendorApplication::where('event_id', $event->id)
            ->where('vendor_profile_id', $profile->id)
            ->first();

        if ($existing) {
            throw ValidationException::withMessages([
                'vendor_profile_id' => ['You have already applied to this event with this business.'],
            ]);
        }

        if (($id = $data['requested_stall_type_id'] ?? null)) {
            $this->assertStallTypeBelongsToEvent($id, $event);
        }

        $application = DB::transaction(function () use ($data, $event, $profile, $request, $handler) {
            $submission = null;

            $form = FormDefinition::where('key', FormDefinition::KEY_VENDOR_APPLICATION)->first();

            // Answers are only validated once the vendor actually sends the
            // application. Running the form's required rules here would make it
            // impossible to save a half-finished draft, which is exactly what a
            // draft is for — and would push vendors into one long sitting.
            if ($form && filled($data['answers'] ?? null)) {
                $submission = $handler->handle($form, $data['answers'], [
                    'event_id' => $event->id,
                    'user_id' => $request->user()->id,
                ], validate: false);
            }

            return VendorApplication::create([
                'event_id' => $event->id,
                'vendor_profile_id' => $profile->id,
                'requested_stall_type_id' => $data['requested_stall_type_id'] ?? null,
                'form_submission_id' => $submission?->id,
            ]);
        });

        return (new VendorApplicationResource(
            $application->load(['event', 'profile', 'requestedStallType'])
        ))->response()->setStatusCode(201);
    }

    /**
     * Update a draft: the requested tier, the answers, or both.
     *
     * Answers are stored unvalidated here for the same reason they are on
     * create — a draft is allowed to be incomplete. The submit step is where the
     * form's rules are actually enforced.
     */
    public function update(Request $request, VendorApplication $application, FormSubmissionHandler $handler): VendorApplicationResource
    {
        $this->authorize('update', $application);

        $data = $request->validate([
            'requested_stall_type_id' => ['nullable', 'integer', 'exists:vendor_stall_types,id'],
            'answers' => ['nullable', 'array'],
        ]);

        if (($id = $data['requested_stall_type_id'] ?? null)) {
            $this->assertStallTypeBelongsToEvent($id, $application->event);
        }

        DB::transaction(function () use ($application, $data, $request, $handler) {
            if (array_key_exists('requested_stall_type_id', $data)) {
                $application->update(['requested_stall_type_id' => $data['requested_stall_type_id']]);
            }

            if (! array_key_exists('answers', $data)) {
                return;
            }

            $form = FormDefinition::where('key', FormDefinition::KEY_VENDOR_APPLICATION)->first();

            if (! $form) {
                return;
            }

            // Replaced rather than merged: a re-save carries the whole answer
            // set, and keeping the old rows would leave answers to questions the
            // vendor has since cleared.
            $application->submission?->delete();

            $submission = $handler->handle($form, $data['answers'], [
                'event_id' => $application->event_id,
                'user_id' => $request->user()->id,
            ], validate: false);

            $application->update(['form_submission_id' => $submission->id]);
        });

        return new VendorApplicationResource(
            $application->fresh()->load(['event', 'profile', 'requestedStallType', 'submission.answers'])
        );
    }

    /**
     * Send the application for review.
     *
     * This is where the form's rules finally bite: everything the admin marked
     * required must be answered before a reviewer sees it, even though the draft
     * was allowed to be incomplete along the way.
     */
    public function submit(Request $request, VendorApplication $application, FormSubmissionHandler $handler): VendorApplicationResource
    {
        $this->authorize('submit', $application);

        $this->assertAnswersComplete($application, $handler);

        $application = $this->machine->transition(
            $application,
            VendorApplication::STATUS_SUBMITTED,
            $request->user(),
            VendorApplicationEvent::ACTOR_VENDOR,
        );

        return new VendorApplicationResource(
            $application->load(['event', 'profile', 'requestedStallType'])
        );
    }

    public function withdraw(Request $request, VendorApplication $application): VendorApplicationResource
    {
        $this->authorize('withdraw', $application);

        $data = $request->validate([
            'note' => ['required', 'string', 'max:1000'],
        ]);

        $application = $this->machine->transition(
            $application,
            VendorApplication::STATUS_WITHDRAWN,
            $request->user(),
            VendorApplicationEvent::ACTOR_VENDOR,
            $data['note'],
        );

        return new VendorApplicationResource($application->load(['event', 'profile']));
    }

    /**
     * Re-run the form's own rules over the answers already saved.
     *
     * The handler builds its rules from the live field definitions, so a
     * question an admin marks required today is enforced on the next submit
     * with no code change here. Nothing is written — this only raises the same
     * ValidationException the public form would.
     *
     * @throws ValidationException
     */
    protected function assertAnswersComplete(VendorApplication $application, FormSubmissionHandler $handler): void
    {
        $form = FormDefinition::where('key', FormDefinition::KEY_VENDOR_APPLICATION)->first();

        if (! $form || $form->fields()->where('is_required', true)->doesntExist()) {
            return;
        }

        $answers = [];

        foreach ($application->submission?->answers ?? [] as $answer) {
            $answers[$answer->field_slug] = $answer->values ?? $answer->value;
        }

        $handler->validateAnswers($form, $answers);
    }

    /**
     * @return array<int, int>
     */
    protected function profileIds(Request $request): array
    {
        return VendorProfile::where('user_id', $request->user()->id)
            ->pluck('id')
            ->all();
    }

    /**
     * @throws ValidationException
     */
    protected function assertStallTypeBelongsToEvent(int $stallTypeId, ?Event $event): void
    {
        $belongs = VendorStallType::whereKey($stallTypeId)
            ->where('event_id', $event?->id)
            ->where('is_active', true)
            ->exists();

        if (! $belongs) {
            throw ValidationException::withMessages([
                'requested_stall_type_id' => ['That stall type is not available for this event.'],
            ]);
        }
    }
}
