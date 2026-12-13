<?php

namespace App\Http\Resources;

use App\Models\VendorApplicationEvent;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * One audit row. Admin-facing only — `note` frequently holds the internal
 * reasoning behind a decision, so this resource must never be attached to a
 * vendor-facing payload.
 *
 * @mixin VendorApplicationEvent
 */
class VendorApplicationEventResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'from_status' => $this->from_status,
            'to_status' => $this->to_status,
            'actor_type' => $this->actor_type,
            'actor_name' => $this->whenLoaded('actor', fn () => $this->actor?->name),
            'note' => $this->note,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
