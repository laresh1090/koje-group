<?php

namespace App\Models;

use App\Models\Concerns\FlushesCatalogueCache;
use App\Models\Concerns\HasSlugFromName;
use App\Support\CatalogueCache;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A Koje Originals collection (Heritage, Occasion, Everyday Luxe…).
 */
class OriginalsCollection extends Model
{
    use FlushesCatalogueCache, HasSlugFromName;

    protected const CATALOGUE_CACHE_KEY = CatalogueCache::ORIGINALS;

    protected $fillable = ['slug', 'name', 'tagline', 'cover_image', 'position', 'is_active'];

    protected $attributes = ['is_active' => true, 'position' => 0];

    protected function casts(): array
    {
        return ['position' => 'integer', 'is_active' => 'boolean'];
    }

    /** @return HasMany<OriginalsOutfit, $this> */
    public function outfits(): HasMany
    {
        return $this->hasMany(OriginalsOutfit::class)->orderBy('position')->orderBy('id');
    }
}
