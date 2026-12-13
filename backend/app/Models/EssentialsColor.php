<?php

namespace App\Models;

use App\Models\Concerns\FlushesCatalogueCache;
use App\Support\CatalogueCache;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** A colour a product comes in (name + swatch). */
class EssentialsColor extends Model
{
    use FlushesCatalogueCache;

    protected const CATALOGUE_CACHE_KEY = CatalogueCache::ESSENTIALS;

    protected $fillable = ['essentials_product_id', 'name', 'hex', 'position'];

    protected function casts(): array
    {
        return ['position' => 'integer'];
    }

    /** @return BelongsTo<EssentialsProduct, $this> */
    public function product(): BelongsTo
    {
        return $this->belongsTo(EssentialsProduct::class, 'essentials_product_id');
    }

    /** @return HasMany<EssentialsVariant, $this> */
    public function variants(): HasMany
    {
        return $this->hasMany(EssentialsVariant::class);
    }
}
