<?php

namespace App\Models\Concerns;

use App\Support\CatalogueCache;

/**
 * Drops a shop catalogue from the cache whenever one of its rows is saved or
 * deleted. The using model names the catalogue in CATALOGUE_CACHE_KEY.
 *
 * Query-builder writes (->update() / ->delete() on a query) fire no model
 * events; code doing those calls CatalogueCache::forget() itself, and the
 * short TTL covers anything missed.
 */
trait FlushesCatalogueCache
{
    public static function bootFlushesCatalogueCache(): void
    {
        $flush = fn () => CatalogueCache::forget(static::CATALOGUE_CACHE_KEY);

        static::saved($flush);
        // increment()/decrement() — how orders take and return stock — fire
        // "updated" but not "saved".
        static::updated($flush);
        static::deleted($flush);
    }
}
