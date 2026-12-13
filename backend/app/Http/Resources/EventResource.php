<?php

namespace App\Http\Resources;

use App\Models\Event;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Event
 */
class EventResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $isAdmin = $request->user()?->isAdmin() ?? false;

        return [
            'id' => $this->id,
            'title' => $this->title,
            'slug' => $this->slug,
            'event_type' => $this->event_type ?? 'normal',
            'summary' => $this->summary,
            'description' => $this->description,
            'expectations' => $this->expectations ?? [],
            // Event times are wall-clock times ("the event starts at 3pm"), not
            // instants on a global timeline. They are emitted WITHOUT a timezone
            // suffix so the browser does not shift them into the viewer's zone.
            'starts_at' => $this->starts_at?->format('Y-m-d\TH:i:s'),
            'ends_at' => $this->ends_at?->format('Y-m-d\TH:i:s'),
            'venue' => $this->venue,
            'address' => $this->address,
            'banner_image' => $this->banner_image,
            'capacity' => $this->capacity,
            'registrations_closed' => $this->registrations_closed,
            'registration_closes_at' => $this->registration_closes_at?->format('Y-m-d\TH:i:s'),
            'is_published' => $this->is_published,
            'donations_enabled' => $this->donations_enabled,
            'volunteers_enabled' => $this->volunteers_enabled,
            'feedback_enabled' => $this->feedbackEnabled(),
            // Resolved accounts (event-scoped, else global) attached by
            // PublicEventController so the client never reimplements the
            // cascade. Absent on list endpoints, where it is not needed.
            'donation_accounts' => DonationAccountResource::collection(
                $this->whenLoaded('resolvedDonationAccounts'),
            ),
            'registrations_count' => $this->whenCounted('registrations'),
            'popup_vendor_applications_count' => $this->whenCounted('popupVendorApplications'),
            'selected_vendors_count' => $this->whenHas('selected_vendors_count'),
            'paid_vendors_count' => $this->whenHas('paid_vendors_count'),
            'is_full' => $this->isFull(),
            // Derived server-side so the client never reimplements the rules —
            // and so the button the visitor sees matches what the API accepts.
            'has_ended' => $this->hasEnded(),
            'accepts_registrations' => $this->acceptsRegistrations(),
            'registration_closed_reason' => $this->registrationClosedReason(),

            // Pop-up market vendors. Fees are set per vendor, not here.
            'vendor_registrations_closed' => (bool) $this->vendor_registrations_closed,
            'vendor_registration_closes_at' => $this->vendor_registration_closes_at?->format('Y-m-d\TH:i:s'),
            // The pop-up a vendor sees after signing up. Null = use the form's wording.
            'vendor_success_title' => $this->vendor_success_title,
            'vendor_success_body' => $this->vendor_success_body,
            // The pop-up a guest sees after registering. Null = use the form's wording.
            'registration_success_title' => $this->registration_success_title,
            'registration_success_body' => $this->registration_success_body,
            // What every selected vendor pays for this pop-up market. Null = free.
            'vendor_fee' => $this->vendor_fee !== null ? (float) $this->vendor_fee : null,
            'accepts_vendor_registrations' => $this->acceptsVendorRegistrations(),

            // Vendor settings. The window and the flag are safe to publish —
            // the public vendors page needs them — but the GUIDE, the marketing
            // copy and the agreement text are NOT: those unlock only once a
            // vendor has paid, and exposing them here would route straight past
            // VendorResourceController's gate. Admin-only, deliberately.
            'vendor_applications_enabled' => $this->vendor_applications_enabled,
            'vendor_applications_open_at' => $this->vendor_applications_open_at?->format('Y-m-d\TH:i:s'),
            'vendor_applications_close_at' => $this->vendor_applications_close_at?->format('Y-m-d\TH:i:s'),
            'vendor_capacity' => $this->vendor_capacity,
            'vendor_payment_window_days' => $this->vendor_payment_window_days,
            'accepts_vendor_applications' => $this->acceptsVendorApplications(),

            'vendor_guide' => $this->when($isAdmin, $this->vendor_guide),
            'vendor_marketing_copy' => $this->when($isAdmin, $this->vendor_marketing_copy),
            'agreement_body' => $this->when($isAdmin, $this->agreement_body),
            'agreement_version' => $this->when($isAdmin, $this->agreement_version),

            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
