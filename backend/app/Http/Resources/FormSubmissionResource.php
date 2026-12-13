<?php

namespace App\Http\Resources;

use App\Models\FormField;
use App\Models\FormSubmission;
use App\Models\FormSubmissionAnswer;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin FormSubmission */
class FormSubmissionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'form_key' => $this->whenLoaded('form', fn () => $this->form->key),
            'event_id' => $this->event_id,
            'donation_id' => $this->donation_id,
            'full_name' => $this->full_name,
            'email' => $this->email,
            'status' => $this->status,
            'created_at' => $this->created_at?->toIso8601String(),
            'event' => new EventResource($this->whenLoaded('event')),

            // Every answer, in the order the questions were asked, each carrying
            // its own label. This is what lets the admin detail view show the
            // whole response without knowing anything about the form's shape.
            'answers' => $this->whenLoaded('answers', fn () => $this->answers
                ->map(fn (FormSubmissionAnswer $a) => [
                    'field_slug' => $a->field_slug,
                    'field_label' => $a->field_label,
                    'field_type' => $a->field_type,
                    'value' => $a->value,
                    'values' => $a->values,
                    'other_value' => $a->other_value,
                    'display' => $a->display(),
                    // File questions: the file's name and a signed link that
                    // opens it for an hour. Only resolved for file answers.
                    'file' => $a->field_type === FormField::TYPE_FILE && $a->value
                        ? (function () use ($a) {
                            // Shares the relation display() just read: one
                            // lookup per file answer, none if preloaded.
                            $upload = $a->upload;

                            return $upload ? [
                                'name' => $upload->original_name,
                                'size' => $upload->size,
                                'url' => $upload->temporaryUrl(),
                                'download_url' => $upload->temporaryDownloadUrl(),
                            ] : null;
                        })()
                        : null,
                ])
                ->values()
            ),
        ];
    }
}
