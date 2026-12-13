<?php

namespace App\Http\Resources;

use App\Models\EventRegistration;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin EventRegistration
 */
class EventRegistrationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'event_id' => $this->event_id,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'notes' => $this->notes,
            'confirmation_email_sent_at' => $this->confirmation_email_sent_at?->toIso8601String(),
            'followup_email_sent_at' => $this->followup_email_sent_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'event' => new EventResource($this->whenLoaded('event')),
            // Every answer from the registration form, for the admin list.
            'answers' => $this->whenLoaded('submission', fn () => $this->submission
                ? (new FormSubmissionResource($this->submission))->toArray($request)['answers']
                : []),
        ];
    }
}
