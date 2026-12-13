<?php

namespace App\Http\Resources;

use App\Models\OriginalsOutfit;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * An outfit as the shop and the admin see it.
 *
 * The public gets active fabrics only; admin (on admin routes) gets every
 * fabric with its is_active flag, plus the publishing fields.
 *
 * @mixin OriginalsOutfit
 */
class OriginalsOutfitResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $admin = $request->is('api/admin/*');

        $fabrics = $admin ? $this->fabrics : $this->fabrics->where('is_active', true)->values();

        return [
            'id' => $this->id,
            'slug' => $this->slug,
            'name' => $this->name,
            'collection' => $this->collection?->slug,
            'collection_name' => $this->collection?->name,
            'gender' => $this->gender,
            'summary' => $this->summary,
            'description' => $this->description,
            'lead_time' => $this->lead_time,
            'details' => $this->details ?? [],
            'images' => $this->images->pluck('path')->values()->all(),
            'fabrics' => $fabrics->map(fn ($f) => [
                'id' => $f->id,
                'name' => $f->name,
                'note' => $f->note,
                'price' => (float) $f->price,
                'currency' => $f->currency,
                'is_active' => $this->when($admin, $f->is_active),
            ])->values()->all(),   // a plain array, so the MissingValue above is stripped
            'is_featured' => $this->is_featured,
            'is_published' => $this->when($admin, $this->is_published),
            'position' => $this->when($admin, $this->position),
            'orders_count' => $this->when($admin && isset($this->orders_count), fn () => $this->orders_count),
        ];
    }
}
