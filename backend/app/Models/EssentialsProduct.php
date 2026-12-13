<?php

namespace App\Models;

use App\Models\Concerns\FlushesCatalogueCache;
use App\Models\Concerns\HasSlugFromName;
use App\Support\CatalogueCache;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * One ready-to-wear item. Addressed by slug in every URL.
 * Stock is on its variants (colour × size), never on the product.
 */
class EssentialsProduct extends Model
{
    use FlushesCatalogueCache, HasSlugFromName;

    protected const CATALOGUE_CACHE_KEY = CatalogueCache::ESSENTIALS;

    public const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

    protected $fillable = [
        'essentials_category_id',
        'slug',
        'name',
        'gender',
        'summary',
        'details',
        'price',
        'compare_at_price',
        'is_new',
        'is_best_seller',
        'is_published',
        'position',
    ];

    protected $attributes = [
        'is_new' => false,
        'is_best_seller' => false,
        'is_published' => true,
        'position' => 0,
    ];

    protected function casts(): array
    {
        return [
            'details' => 'array',
            'price' => 'decimal:2',
            'compare_at_price' => 'decimal:2',
            'is_new' => 'boolean',
            'is_best_seller' => 'boolean',
            'is_published' => 'boolean',
            'position' => 'integer',
        ];
    }

    /** @return BelongsTo<EssentialsCategory, $this> */
    public function category(): BelongsTo
    {
        return $this->belongsTo(EssentialsCategory::class, 'essentials_category_id');
    }

    /** @return HasMany<EssentialsProductImage, $this> */
    public function images(): HasMany
    {
        return $this->hasMany(EssentialsProductImage::class)->orderBy('position')->orderBy('id');
    }

    /** @return HasMany<EssentialsColor, $this> */
    public function colors(): HasMany
    {
        return $this->hasMany(EssentialsColor::class)->orderBy('position')->orderBy('id');
    }

    /** @return HasMany<EssentialsVariant, $this> */
    public function variants(): HasMany
    {
        return $this->hasMany(EssentialsVariant::class);
    }

    /**
     * What the public may see: published, in an active category.
     *
     * @param  Builder<EssentialsProduct>  $query
     */
    public function scopeVisible(Builder $query): void
    {
        $query->where('is_published', true)
            ->whereHas('category', fn ($q) => $q->where('is_active', true));
    }

    public function isVisible(): bool
    {
        return $this->is_published && (bool) $this->category?->is_active;
    }

    public function totalStock(): int
    {
        return (int) $this->variants->sum('stock');
    }
}
