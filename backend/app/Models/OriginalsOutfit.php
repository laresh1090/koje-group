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
 * One bespoke design. Addressed by slug in every URL.
 */
class OriginalsOutfit extends Model
{
    use FlushesCatalogueCache, HasSlugFromName;

    protected const CATALOGUE_CACHE_KEY = CatalogueCache::ORIGINALS;

    public const GENDERS = ['men', 'women', 'unisex'];

    protected $fillable = [
        'originals_collection_id',
        'slug',
        'name',
        'gender',
        'summary',
        'description',
        'lead_time',
        'details',
        'is_featured',
        'is_published',
        'position',
    ];

    protected $attributes = [
        'gender' => 'unisex',
        'is_featured' => false,
        'is_published' => true,
        'position' => 0,
    ];

    protected function casts(): array
    {
        return [
            'details' => 'array',
            'is_featured' => 'boolean',
            'is_published' => 'boolean',
            'position' => 'integer',
        ];
    }

    /** @return BelongsTo<OriginalsCollection, $this> */
    public function collection(): BelongsTo
    {
        return $this->belongsTo(OriginalsCollection::class, 'originals_collection_id');
    }

    /** @return HasMany<OriginalsOutfitImage, $this> */
    public function images(): HasMany
    {
        return $this->hasMany(OriginalsOutfitImage::class)->orderBy('position')->orderBy('id');
    }

    /** All fabrics, including retired ones (admin view). @return HasMany<OriginalsFabric, $this> */
    public function fabrics(): HasMany
    {
        return $this->hasMany(OriginalsFabric::class)->orderBy('position')->orderBy('id');
    }

    /** Only fabrics a customer can choose. @return HasMany<OriginalsFabric, $this> */
    public function activeFabrics(): HasMany
    {
        return $this->fabrics()->where('is_active', true);
    }

    /** @return HasMany<OriginalsOrder, $this> */
    public function orders(): HasMany
    {
        return $this->hasMany(OriginalsOrder::class);
    }

    /**
     * What the public may see: published, in an active collection.
     *
     * @param  Builder<OriginalsOutfit>  $query
     */
    public function scopeVisible(Builder $query): void
    {
        $query->where('is_published', true)
            ->whereHas('collection', fn ($q) => $q->where('is_active', true));
    }

    public function isVisible(): bool
    {
        return $this->is_published && (bool) $this->collection?->is_active;
    }
}
