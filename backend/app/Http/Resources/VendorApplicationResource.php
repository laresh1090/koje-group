<?php

namespace App\Http\Resources;

use App\Models\VendorApplication;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A vendor application as the VENDOR sees it.
 *
 * Two fields are deliberately absent rather than nulled: `admin_notes` and the
 * transition history, whose `note` column carries the internal reasoning behind
 * a decision. Both are written by admins for admins; a rejected vendor receiving
 * the private sentence explaining why is a real harm, not a cosmetic bug.
 *
 * Absence rather than null matters: a null key is one careless serializer edit
 * away from carrying the value. Admin views use AdminVendorApplicationResource,
 * which adds them back explicitly.
 *
 * @mixin VendorApplication
 */
class VendorApplicationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'event_id' => $this->event_id,
            'vendor_profile_id' => $this->vendor_profile_id,
            'status' => $this->status,

            // What they owe, resolved through the one accessor so an override is
            // honoured here exactly as it is at checkout.
            'fee' => $this->effectiveFee(),
            'fee_currency' => $this->fee_currency,
            'fee_note' => $this->fee_note,
            'payment_due_at' => $this->payment_due_at?->toIso8601String(),
            'is_payment_overdue' => $this->isPaymentOverdue(),

            'stall_number' => $this->stall_number,
            'agreement_version' => $this->agreement_version,
            'agreement_accepted_at' => $this->agreement_accepted_at?->toIso8601String(),

            'is_returning' => $this->is_returning,
            'is_editable' => $this->isEditable(),
            'submitted_at' => $this->submitted_at?->toIso8601String(),
            'decided_at' => $this->decided_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),

            'event' => new EventResource($this->whenLoaded('event')),
            'profile' => new VendorProfileResource($this->whenLoaded('profile')),
            'requested_stall_type' => new VendorStallTypeResource($this->whenLoaded('requestedStallType')),
            'assigned_stall_type' => new VendorStallTypeResource($this->whenLoaded('assignedStallType')),
            'submission' => new FormSubmissionResource($this->whenLoaded('submission')),
        ];
    }
}
