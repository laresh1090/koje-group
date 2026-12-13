<?php

namespace App\Models;

use App\Models\Concerns\FlushesCatalogueCache;
use App\Support\CatalogueCache;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** A photo of a product. The first by position is the cover. */
class EssentialsProductImage extends Model
{
    use FlushesCatalogueCache;

    protected const CATALOGUE_CACHE_KEY = CatalogueCache::ESSENTIALS;

    protected $fillable = ['essentials_product_id', 'path', 'alt', 'position'];

    protected function casts(): array
    {
        return ['position' => 'integer'];
    }

    /** @return BelongsTo<EssentialsProduct, $this> */
    public function product(): BelongsTo
    {
        return $this->belongsTo(EssentialsProduct::class, 'essentials_product_id');
    }
}
