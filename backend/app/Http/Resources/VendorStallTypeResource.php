<?php

namespace App\Http\Resources;

use App\Models\VendorStallType;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A stall tier.
 *
 * `has_room` is public — a vendor needs to know whether a tier is worth
 * requesting. `occupied_count` and `remaining` are admin-only: publishing exact
 * scarcity invites gaming, and the vendor's decision does not improve for
 * knowing that four slots are left rather than some.
 *
 * @mixin VendorStallType
 */
class VendorStallTypeResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $isAdmin = $request->user()?->isAdmin() ?? false;

        return [
            'id' => $this->id,
            'event_id' => $this->event_id,
            'name' => $this->name,
            'description' => $this->description,
            'amount' => $this->amount,
            'currency' => $this->currency,
            'position' => $this->position,
            'is_active' => $this->is_active,
            'has_room' => $this->hasRoom(),

            'capacity' => $this->when($isAdmin, $this->capacity),
            'occupied_count' => $this->when($isAdmin, fn () => $this->occupiedCount()),
            'remaining' => $this->when($isAdmin, fn () => $this->remaining()),
        ];
    }
}
