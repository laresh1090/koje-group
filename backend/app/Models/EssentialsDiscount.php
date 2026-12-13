<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A Koje Essentials discount code. `uses` counts PAID orders only: it goes up
 * when payment is confirmed, so abandoned checkouts never burn a code.
 */
class EssentialsDiscount extends Model
{
    public const TYPES = [
        'percent' => 'Percent off',
        'fixed' => 'Naira off',
        'free_delivery' => 'Free delivery',
    ];

    public const APPLIES_TO = ['all', 'men', 'women', 'categories'];

    protected $fillable = [
        'code', 'description', 'type', 'value', 'min_subtotal', 'starts_at', 'ends_at',
        'max_uses', 'max_uses_per_email', 'first_order_only', 'applies_to', 'category_ids', 'is_active',
    ];

    protected $attributes = [
        'is_active' => true,
        'first_order_only' => false,
        'applies_to' => 'all',
        'uses' => 0,
        'value' => 0,
    ];

    protected function casts(): array
    {
        return [
            'value' => 'float',
            'min_subtotal' => 'float',
            'starts_at' => 'datetime',
            'ends_at' => 'datetime',
            'max_uses' => 'integer',
            'max_uses_per_email' => 'integer',
            'first_order_only' => 'boolean',
            'uses' => 'integer',
            'category_ids' => 'array',
            'is_active' => 'boolean',
        ];
    }

    protected static function booted(): void
    {
        static::saving(fn (self $d) => $d->code = mb_strtoupper(trim((string) $d->code)));
    }

    public static function findByCode(?string $code): ?self
    {
        $code = mb_strtoupper(trim((string) $code));

        return $code === '' ? null : static::where('code', $code)->first();
    }

    /** @return HasMany<EssentialsDiscountRedemption, $this> */
    public function redemptions(): HasMany
    {
        return $this->hasMany(EssentialsDiscountRedemption::class);
    }

    /** Does this code cover a cart line? */
    public function covers(?string $gender, ?int $categoryId): bool
    {
        return match ($this->applies_to) {
            'men', 'women' => $gender === $this->applies_to,
            'categories' => in_array($categoryId, $this->category_ids ?? [], false),
            default => true,
        };
    }
}
