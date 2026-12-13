<?php

namespace App\Http\Resources;

use App\Models\EventDonation;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin EventDonation
 */
class EventDonationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'event_id' => $this->event_id,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            // Self-reported: what the donor said they sent, not a verified
            // payment. Always paired with its currency — amounts in different
            // currencies must never be summed into one figure.
            'pledged_amount' => $this->pledged_amount,
            'currency' => $this->currency,
            'reference' => $this->reference,
            'message' => $this->message,
            'status' => $this->status,
            'created_at' => $this->created_at?->toIso8601String(),
            'event' => new EventResource($this->whenLoaded('event')),
            'account' => new DonationAccountResource($this->whenLoaded('account')),
        ];
    }
}
