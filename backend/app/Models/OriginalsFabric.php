<?php

namespace App\Models;

use App\Models\Concerns\FlushesCatalogueCache;
use App\Support\CatalogueCache;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A fabric an outfit can be made in, with the price of the finished outfit in
 * it. The price is snapshotted onto each order, so editing it here only
 * affects future orders.
 */
class OriginalsFabric extends Model
{
    use FlushesCatalogueCache;

    protected const CATALOGUE_CACHE_KEY = CatalogueCache::ORIGINALS;

    protected $fillable = ['originals_outfit_id', 'name', 'note', 'price', 'currency', 'position', 'is_active'];

    protected $attributes = ['currency' => 'NGN', 'is_active' => true, 'position' => 0];

    protected function casts(): array
    {
        return ['price' => 'decimal:2', 'position' => 'integer', 'is_active' => 'boolean'];
    }

    /** @return BelongsTo<OriginalsOutfit, $this> */
    public function outfit(): BelongsTo
    {
        return $this->belongsTo(OriginalsOutfit::class, 'originals_outfit_id');
    }
}
