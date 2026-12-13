<?php

namespace App\Http\Resources;

use App\Models\EssentialsProduct;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A product as the shop and the admin see it.
 *
 * The public never sees exact stock above PUBLIC_STOCK_CAP: the shop only needs
 * "how many can I add" and "only 2 left", not the warehouse count. Admin (on
 * admin routes) gets real counts, SKUs and the publishing fields.
 *
 * @mixin EssentialsProduct
 */
class EssentialsProductResource extends JsonResource
{
    public const PUBLIC_STOCK_CAP = 10;

    public function toArray(Request $request): array
    {
        $admin = $request->is('api/admin/*');
        $shown = fn (int $n) => $admin ? $n : min($n, self::PUBLIC_STOCK_CAP);

        $colorName = $this->colors->pluck('name', 'id');

        $variants = $this->variants
            ->sortBy(fn ($v) => [array_search($v->size, EssentialsProduct::SIZES, true), $v->essentials_color_id])
            ->values();

        return [
            'id' => $this->id,
            'slug' => $this->slug,
            'name' => $this->name,
            'gender' => $this->gender,
            'category_id' => $this->essentials_category_id,
            'category' => $this->category?->name,
            'summary' => $this->summary,
            'details' => $this->details ?? [],
            'price' => (float) $this->price,
            'compare_at_price' => $this->compare_at_price !== null ? (float) $this->compare_at_price : null,
            'is_new' => $this->is_new,
            'is_best_seller' => $this->is_best_seller,
            'images' => $this->images->pluck('path')->values()->all(),
            'colors' => $this->colors->map(fn ($c) => [
                'id' => $c->id,
                'name' => $c->name,
                'hex' => $c->hex,
            ])->values()->all(),
            'variants' => $variants->map(fn ($v) => [
                'id' => $v->id,
                'color_id' => $v->essentials_color_id,
                'color' => $v->essentials_color_id ? $colorName->get($v->essentials_color_id) : null,
                'size' => $v->size,
                'stock' => $shown($v->stock),
                ...($admin ? ['sku' => $v->sku] : []),
            ])->all(),
            // Every size, summed across colours: what the size buttons and filters use.
            'sizes' => collect(EssentialsProduct::SIZES)->map(fn ($size) => [
                'label' => $size,
                'stock' => $shown((int) $variants->where('size', $size)->sum('stock')),
            ])->all(),
            'is_published' => $this->when($admin, $this->is_published),
            'position' => $this->when($admin, $this->position),
        ];
    }
}
