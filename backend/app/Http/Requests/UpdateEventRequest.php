<?php

namespace App\Http\Requests;

use App\Models\Event;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateEventRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null && $this->user()->isAdmin();
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $eventId = $this->route('event')?->id;

        return [
            'title' => ['sometimes', 'required', 'string', 'max:255'],
            'slug' => [
                'nullable', 'string', 'max:255',
                Rule::unique('events', 'slug')->ignore($eventId),
            ],
            'summary' => ['nullable', 'string', 'max:500'],
            'description' => ['nullable', 'string'],
            // Only validated when sent, so events created before this field
            // existed can still be updated without it.
            'expectations' => ['sometimes', 'required', 'array', 'min:1'],
            'expectations.*' => ['required', 'string', 'max:255'],
            'starts_at' => ['sometimes', 'required', 'date'],
            'ends_at' => ['nullable', 'date', 'after_or_equal:starts_at'],
            'venue' => ['nullable', 'string', 'max:255'],
            'address' => ['nullable', 'string', 'max:255'],
            'banner_image' => ['nullable', 'string', 'max:2048'],
            'capacity' => ['nullable', 'integer', 'min:1'],
            'registrations_closed' => ['boolean'],
            'registration_closes_at' => ['nullable', 'date'],
            'is_published' => ['boolean'],
            'donations_enabled' => ['boolean'],
            'volunteers_enabled' => ['boolean'],
            // Not a column — stored per (event, form) in event_form_settings.
            'feedback_enabled' => ['boolean'],
            // Normal event, or a pop-up market that also takes vendors.
            'event_type' => ['sometimes', 'required', Rule::in(Event::TYPES)],
            'vendor_registrations_closed' => ['boolean'],
            'vendor_registration_closes_at' => ['nullable', 'date'],
            'vendor_success_title' => ['nullable', 'string', 'max:255'],
            'vendor_success_body' => ['nullable', 'string', 'max:2000'],
            'registration_success_title' => ['nullable', 'string', 'max:255'],
            'registration_success_body' => ['nullable', 'string', 'max:2000'],
            'vendor_fee' => ['nullable', 'numeric', 'min:0', 'max:99999999.99'],
        ];
    }
}
