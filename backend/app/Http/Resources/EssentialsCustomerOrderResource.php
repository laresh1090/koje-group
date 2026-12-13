<?php

namespace App\Http\Resources;

use App\Models\EssentialsOrder;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * An Essentials order as its customer sees it.
 *
 * Guest tracking (order number + email) gets the "short" form: no street
 * address, phone or notes, so a leaked order number gives away little.
 * My Orders (the signed-in owner) also gets the address.
 *
 * @mixin EssentialsOrder
 */
class EssentialsCustomerOrderResource extends JsonResource
{
    public bool $full = false;

    public function full(): static
    {
        $this->full = true;

        return $this;
    }

    public function toArray(Request $request): array
    {
        return [
            'reference' => $this->reference,
            'status' => $this->status,
            'status_label' => EssentialsOrder::STATUSES[$this->status] ?? $this->status,
            'method' => $this->method,
            'place_name' => $this->place_name,
            // Pickup: address and hours of a public pickup point. Delivery: the ETA.
            'place_detail' => $this->place_detail,
            'city' => $this->city,
            'state' => $this->state,
            'subtotal' => (float) $this->subtotal,
            'delivery_fee' => (float) $this->delivery_fee,
            'discount' => (float) $this->discount,
            'discount_code' => $this->discount_code,
            'total' => (float) $this->total,
            'created_at' => $this->created_at?->toIso8601String(),
            'paid_at' => $this->paid_at?->toIso8601String(),
            'packed_at' => $this->packed_at?->toIso8601String(),
            'dispatched_at' => $this->dispatched_at?->toIso8601String(),
            'completed_at' => $this->completed_at?->toIso8601String(),
            'cancelled_at' => $this->cancelled_at?->toIso8601String(),
            'refunded_at' => $this->refunded_at?->toIso8601String(),
            'items' => $this->items->map(fn ($i) => [
                'name' => $i->name,
                'slug' => $i->slug,
                'size' => $i->size,
                'color' => $i->color,
                'image' => $i->image,
                'qty' => $i->qty,
                'line_total' => (float) $i->line_total,
            ])->all(),
            $this->mergeWhen($this->full, fn () => [
                'name' => $this->name,
                'phone' => $this->phone,
                'address' => $this->address,
                'landmark' => $this->landmark,
            ]),
        ];
    }
}
