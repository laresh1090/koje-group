<?php

namespace App\Support;

use Closure;
use Illuminate\Support\Facades\Cache;

/**
 * Short-lived cache for the two public shop catalogues.
 *
 * Every shop page load used to run 5–7 queries for data that changes a few
 * times a day. Each catalogue is now built at most once a minute, and dropped
 * at once when an admin edits anything in it (see FlushesCatalogueCache) or
 * stock moves on a paid or cancelled order.
 */
class CatalogueCache
{
    public const ESSENTIALS = 'catalogue:essentials';

    public const ORIGINALS = 'catalogue:originals';

    /** Upper bound on staleness for any change that slips past the flush hooks. */
    public const TTL_SECONDS = 60;

    /**
     * @template T
     *
     * @param  Closure(): T  $build
     * @return T
     */
    public static function remember(string $key, Closure $build): mixed
    {
        return Cache::remember($key, self::TTL_SECONDS, $build);
    }

    public static function forget(string $key): void
    {
        Cache::forget($key);
    }
}
