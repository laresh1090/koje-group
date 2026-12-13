<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;

/**
 * Koje Essentials store settings: a small key/value table, edited on the
 * admin "Store settings" page and cached until the next save.
 */
class EssentialsSetting extends Model
{
    protected $primaryKey = 'key';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = ['key', 'value'];

    /** Every key the admin page can edit, with its default. */
    public const DEFAULTS = [
        'orders_email' => null,
        'low_stock_threshold' => '3',
        'abandon_after_hours' => '24',
    ];

    private const CACHE_KEY = 'essentials_settings';

    /** @return array<string, string|null> */
    public static function values(): array
    {
        $saved = Cache::rememberForever(self::CACHE_KEY, fn () => static::query()->pluck('value', 'key')->all());

        return array_merge(self::DEFAULTS, array_intersect_key($saved, self::DEFAULTS));
    }

    public static function get(string $key): ?string
    {
        return static::values()[$key] ?? null;
    }

    /** @param array<string, string|null> $values */
    public static function put(array $values): void
    {
        foreach (array_intersect_key($values, self::DEFAULTS) as $key => $value) {
            static::query()->updateOrCreate(['key' => $key], ['value' => $value]);
        }
        Cache::forget(self::CACHE_KEY);
    }

    /** A size counts as "running low" at this many left or fewer. */
    public static function lowStock(): int
    {
        return max(0, (int) static::get('low_stock_threshold'));
    }

    /** Unpaid orders are cancelled after this many hours. */
    public static function abandonAfterHours(): int
    {
        return max(1, (int) static::get('abandon_after_hours'));
    }

    /**
     * Where "new order" emails go: the saved address, else the site's admin
     * address from .env, else nowhere.
     */
    public static function ordersEmail(): ?string
    {
        return static::get('orders_email') ?: (config('mail.admin_address')[0] ?? null);
    }
}
