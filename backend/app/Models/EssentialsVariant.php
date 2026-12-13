<?php

namespace App\Models;

use App\Models\Concerns\FlushesCatalogueCache;
use App\Support\CatalogueCache;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** One shelf: a product in one colour (or none) and one size, with its stock count. */
class EssentialsVariant extends Model
{
    use FlushesCatalogueCache;

    protected const CATALOGUE_CACHE_KEY = CatalogueCache::ESSENTIALS;

    protected $fillable = ['essentials_product_id', 'essentials_color_id', 'size', 'sku', 'stock'];

    protected $attributes = ['stock' => 0];

    protected function casts(): array
    {
        return ['stock' => 'integer'];
    }

    /** @return BelongsTo<EssentialsProduct, $this> */
    public function product(): BelongsTo
    {
        return $this->belongsTo(EssentialsProduct::class, 'essentials_product_id');
    }

    /** @return BelongsTo<EssentialsColor, $this> */
    public function color(): BelongsTo
    {
        return $this->belongsTo(EssentialsColor::class, 'essentials_color_id');
    }
}
