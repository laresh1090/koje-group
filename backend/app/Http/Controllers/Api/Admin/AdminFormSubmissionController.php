<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Api\Admin\Concerns\PaginatesAdminLists;
use App\Http\Controllers\Controller;
use App\Http\Resources\FormSubmissionResource;
use App\Models\FormDefinition;
use App\Models\FormSubmission;
use App\Models\FormSubmissionAnswer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminFormSubmissionController extends Controller
{
    use PaginatesAdminLists;

    public function index(Request $request, FormDefinition $form): AnonymousResourceCollection
    {
        $query = $form->submissions()
            ->with(['event' => fn ($q) => $q->withListingData(), 'answers.field.options'])
            ->latest();

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        if ($eventId = $request->query('event_id')) {
            $query->where('event_id', $eventId);
        }

        // One box searching name and email together: the admin knows who they
        // are looking for, not which column that person's text landed in.
        if ($search = trim((string) $request->query('search'))) {
            $query->where(function ($q) use ($search) {
                $q->where('full_name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%");
            });
        }

        return FormSubmissionResource::collection($query->paginate(self::PER_PAGE));
    }

    /** The full response, every answer included. */
    public function show(FormSubmission $submission): FormSubmissionResource
    {
        return new FormSubmissionResource(
            $submission->load(['form', 'event', 'answers.field.options'])
        );
    }

    public function update(Request $request, FormSubmission $submission): FormSubmissionResource
    {
        $data = $request->validate([
            'status' => ['required', Rule::in(FormSubmission::STATUSES)],
        ]);

        $submission->update($data);

        return new FormSubmissionResource(
            $submission->load(['form', 'event', 'answers.field.options'])
        );
    }

    public function destroy(FormSubmission $submission): JsonResponse
    {
        $submission->delete();

        return response()->json(['message' => 'Response deleted.']);
    }

    /**
     * CSV of every response to this form.
     *
     * Columns are derived from the form's current questions, so a question the
     * admin adds today appears in tomorrow's export with no code change. An
     * answer to a since-deleted question is dropped from the grid rather than
     * shifting every later column out of alignment.
     */
    public function export(FormDefinition $form): StreamedResponse
    {
        $fields = $form->orderedFields()->get();

        $headers = [
            'Submitted',
            'Name',
            'Email',
            'Event',
            'Status',
            ...$fields->pluck('label')->all(),
        ];

        $filename = $form->key.'-responses.csv';

        return response()->streamDownload(function () use ($form, $fields, $headers) {
            $out = fopen('php://output', 'w');
            fputcsv($out, $headers);

            $form->submissions()
                ->with(['event', 'answers.field.options'])
                ->orderBy('id')
                ->chunk(200, function ($submissions) use ($fields, $out) {
                    FormSubmissionAnswer::preloadUploads($submissions->pluck('answers')->flatten());

                    foreach ($submissions as $submission) {
                        $bySlug = $submission->answers->keyBy('field_slug');

                        $row = [
                            $submission->created_at?->toDateTimeString(),
                            $submission->full_name,
                            $submission->email,
                            $submission->event?->title ?? 'General',
                            $submission->status,
                        ];

                        foreach ($fields as $field) {
                            $row[] = $bySlug->get($field->slug)?->display() ?? '';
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
