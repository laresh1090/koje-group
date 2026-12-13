<?php

namespace App\Models;

use App\Models\Concerns\FlushesCatalogueCache;
use App\Support\CatalogueCache;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** A photo of an outfit. The first by position is the cover. */
class OriginalsOutfitImage extends Model
{
    use FlushesCatalogueCache;

    protected const CATALOGUE_CACHE_KEY = CatalogueCache::ORIGINALS;

    protected $fillable = ['originals_outfit_id', 'path', 'position'];

    protected function casts(): array
    {
        return ['position' => 'integer'];
    }

    /** @return BelongsTo<OriginalsOutfit, $this> */
    public function outfit(): BelongsTo
    {
        return $this->belongsTo(OriginalsOutfit::class, 'originals_outfit_id');
    }
}
