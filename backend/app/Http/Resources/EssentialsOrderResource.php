<?php

namespace App\Http\Resources;

use App\Models\EssentialsOrder;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * An Essentials order for the admin desk. Items, history and payments are
 * included only when loaded (the detail page), so the list stays light.
 *
 * @mixin EssentialsOrder
 */
class EssentialsOrderResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'reference' => $this->reference,
            'status' => $this->status,
            'status_label' => EssentialsOrder::STATUSES[$this->status] ?? $this->status,
            'next' => collect($this->nextStatuses())
                ->map(fn ($s) => ['status' => $s, 'label' => EssentialsOrder::STATUSES[$s]])->all(),
            'customer' => [
                'name' => $this->name,
                'email' => $this->email,
                'phone' => $this->phone,
                'has_account' => $this->user_id !== null,
            ],
            'method' => $this->method,
            'place_name' => $this->place_name,
            'place_detail' => $this->place_detail,
            'address' => $this->address,
            'city' => $this->city,
            'state' => $this->state,
            'landmark' => $this->landmark,
            'notes' => $this->notes,
            'subtotal' => (float) $this->subtotal,
            'delivery_fee' => (float) $this->delivery_fee,
            'discount' => (float) $this->discount,
            'discount_code' => $this->discount_code,
            'total' => (float) $this->total,
            'currency' => $this->currency,
            'needs_attention' => $this->needs_attention,
            'attention_note' => $this->attention_note,
            'admin_notes' => $this->admin_notes,
            'emails_sent' => (object) ($this->emails_sent ?? []),
            'items_count' => $this->whenCounted('items', fn () => (int) $this->items_count),
            'qty_count' => $this->when(isset($this->qty_count), fn () => (int) $this->qty_count),
            'created_at' => $this->created_at?->toIso8601String(),
            'paid_at' => $this->paid_at?->toIso8601String(),
            'packed_at' => $this->packed_at?->toIso8601String(),
            'dispatched_at' => $this->dispatched_at?->toIso8601String(),
            'completed_at' => $this->completed_at?->toIso8601String(),
            'cancelled_at' => $this->cancelled_at?->toIso8601String(),
            'refunded_at' => $this->refunded_at?->toIso8601String(),
            'items' => $this->whenLoaded('items', fn () => $this->items->map(fn ($i) => [
                'id' => $i->id,
                'name' => $i->name,
                'slug' => $i->slug,
                'size' => $i->size,
                'color' => $i->color,
                'image' => $i->image,
                'unit_price' => (float) $i->unit_price,
                'qty' => $i->qty,
                'qty_taken' => $i->qty_taken,
                'line_total' => (float) $i->line_total,
            ])->all()),
            'events' => $this->whenLoaded('events', fn () => $this->events->map(fn ($e) => [
                'id' => $e->id,
                'from_status' => $e->from_status,
                'to_status' => $e->to_status,
                'label' => EssentialsOrder::STATUSES[$e->to_status] ?? $e->to_status,
                'note' => $e->note,
                'by' => $e->user?->name,
                'at' => $e->created_at?->toIso8601String(),
            ])->all()),
            'payments' => $this->whenLoaded('payments', fn () => $this->payments->map(fn ($p) => [
                'id' => $p->id,
                'provider' => $p->provider,
                'reference' => $p->provider_reference ?? $p->our_reference,
                'status' => $p->status,
                'amount' => (float) $p->amount,
                'channel' => $p->channel,
                'paid_at' => $p->paid_at?->toIso8601String(),
                'created_at' => $p->created_at?->toIso8601String(),
            ])->all()),
        ];
    }
}
