<?php

namespace App\Services;

use App\Models\EssentialsDeliveryZone;
use App\Models\EssentialsDiscount;
use App\Models\EssentialsDiscountRedemption;
use App\Models\EssentialsOrder;
use App\Models\EssentialsPickupPoint;
use App\Models\EssentialsProduct;
use App\Models\EssentialsVariant;
use Illuminate\Support\Collection;

/**
 * Prices a cart from the DATABASE, never from the browser.
 *
 * The browser sends only what it wants (product slug, size, colour, quantity)
 * and how it wants it (delivery zone or pickup point). Everything with a price
 * on it is looked up here, so a tampered cart cannot change what is charged.
 *
 * Each line comes back with a `problem` when it cannot be bought as asked:
 *   removed       the product is gone or hidden, or that size/colour isn't sold
 *   sold_out      none left
 *   only_n_left   fewer left than asked for (`available` says how many)
 * Checkout refuses a cart with any problem; the cart page shows them.
 *
 * A discount code is checked here too. A code that can't be used comes back
 * as `code_error` (a plain reason) and is simply not applied.
 */
class EssentialsCartPricer
{
    public const INVALID_CODE = "That code isn't valid.";

    /**
     * @param  list<array{slug: string, size: string, color?: string|null, qty: int}>  $items
     * @return array{
     *     lines: list<array<string, mixed>>,
     *     problems: int,
     *     subtotal: float,
     *     delivery_fee: float,
     *     total: float,
     *     currency: string,
     *     method: string,
     *     place: array{id: int, name: string, detail: string|null}|null
     * }
     */
    public function quote(array $items, string $method, ?int $zoneId = null, ?int $pickupId = null, ?string $code = null, ?string $email = null): array
    {
        $products = EssentialsProduct::visible()
            ->with(['images', 'colors', 'variants'])
            ->whereIn('slug', collect($items)->pluck('slug')->unique()->all())
            ->get()
            ->keyBy('slug');

        $lines = [];
        $seen = [];

        foreach ($items as $item) {
            $color = filled($item['color'] ?? null) ? (string) $item['color'] : null;
            $key = "{$item['slug']}|{$item['size']}|".($color ?? '');

            // The same product+size+colour twice is merged, not double-counted against stock.
            if (isset($seen[$key])) {
                $lines[$seen[$key]]['qty'] += (int) $item['qty'];
                $lines[$seen[$key]] = $this->check($lines[$seen[$key]]);

                continue;
            }

            $product = $products->get($item['slug']);
            $variant = $product ? $this->variantFor($product, $item['size'], $color) : null;

            $line = [
                'key' => $key,
                'slug' => $item['slug'],
                'size' => $item['size'],
                'color' => $color,
                'qty' => (int) $item['qty'],
                'name' => $product?->name,
                'image' => $product?->images->first()?->path,
                'product_id' => $product?->id,
                'variant_id' => $variant?->id,
                'unit_price' => $product ? (float) $product->price : 0.0,
                'compare_at_price' => $product?->compare_at_price !== null ? (float) $product->compare_at_price : null,
                'stock' => $variant?->stock ?? 0,
                'exists' => (bool) $variant,
                'gender' => $product?->gender,
                'category_id' => $product?->essentials_category_id,
            ];

            $seen[$key] = count($lines);
            $lines[] = $this->check($line);
        }

        $place = $this->place($method, $zoneId, $pickupId);
        $subtotal = round(collect($lines)->sum('line_total'), 2);
        $fee = $place ? (float) $place['fee'] : 0.0;
        $deal = $this->applyCode($code, $email, $lines, $subtotal, $fee);

        return [
            // Real stock counts are for the server only.
            'lines' => array_map(fn ($l) => collect($l)->except(['stock', 'exists', 'gender', 'category_id'])->all(), $lines),
            'problems' => collect($lines)->whereNotNull('problem')->count(),
            'subtotal' => $subtotal,
            'delivery_fee' => $fee,
            'discount' => $deal['amount'],
            'discount_code' => $deal['code'],
            'code_error' => $deal['error'],
            'total' => max(0.0, round($subtotal + $fee - $deal['amount'], 2)),
            'currency' => 'NGN',
            'method' => $method,
            'place' => $place ? collect($place)->except('fee')->all() : null,
        ];
    }

    /**
     * Check a code against the cart. Per-email rules need the email, so they
     * are checked once it is known (always at checkout).
     *
     * @return array{amount: float, code: array{id: int, code: string, type: string, label: string}|null, error: string|null}
     */
    protected function applyCode(?string $code, ?string $email, array $lines, float $subtotal, float $fee): array
    {
        $none = ['amount' => 0.0, 'code' => null, 'error' => null];
        if (blank($code)) {
            return $none;
        }

        $d = EssentialsDiscount::findByCode($code);
        $email = filled($email) ? mb_strtolower(trim($email)) : null;
        $naira = fn ($n) => '₦'.number_format((float) $n);

        $error = match (true) {
            ! $d || ! $d->is_active => self::INVALID_CODE,
            $d->starts_at && $d->starts_at->isFuture() => "That code isn't active yet.",
            $d->ends_at && $d->ends_at->isPast() => 'That code has expired.',
            $d->max_uses !== null && $d->uses >= $d->max_uses => 'That code has been fully used.',
            $email && $d->max_uses_per_email !== null
                && EssentialsDiscountRedemption::where('essentials_discount_id', $d->id)->where('email', $email)->count() >= $d->max_uses_per_email => "You've already used that code.",
            $email && $d->first_order_only
                && EssentialsOrder::where('email', $email)->whereNotNull('paid_at')->exists() => 'That code is for a first order only.',
            $d->min_subtotal !== null && $subtotal < $d->min_subtotal => 'Spend at least '.$naira($d->min_subtotal).' to use that code.',
            default => null,
        };

        if ($error) {
            return [...$none, 'error' => $error];
        }

        // Only lines the code covers count (sale prices included; never below ₦0).
        $eligible = collect($lines)
            ->filter(fn ($l) => $l['problem'] === null && $d->covers($l['gender'], $l['category_id']))
            ->sum('line_total');

        if ($d->type !== 'free_delivery' && $eligible <= 0) {
            return [...$none, 'error' => "That code doesn't apply to the items in your bag."];
        }

        $amount = match ($d->type) {
            'percent' => round($eligible * min($d->value, 100) / 100),
            'fixed' => min($d->value, $eligible),
            'free_delivery' => $fee,
            default => 0.0,
        };

        $label = match ($d->type) {
            'percent' => rtrim(rtrim(number_format($d->value, 2), '0'), '.').'% off',
            'fixed' => $naira($d->value).' off',
            default => 'Free delivery',
        };

        return ['amount' => (float) $amount, 'code' => ['id' => $d->id, 'code' => $d->code, 'type' => $d->type, 'label' => $label], 'error' => null];
    }

    /** @param array<string, mixed> $line */
    protected function check(array $line): array
    {
        $available = $line['exists'] ? $line['stock'] : 0;
        $line['available'] = min($available, 10);   // same cap the shop shows
        $line['problem'] = match (true) {
            ! $line['exists'] => 'removed',
            $available <= 0 => 'sold_out',
            $available < $line['qty'] => 'only_n_left',
            default => null,
        };
        $line['line_total'] = $line['problem'] === null ? round($line['unit_price'] * $line['qty'], 2) : 0.0;

        return $line;
    }

    /** Colour matched by name (case-insensitive); products with no colours have colourless variants. */
    protected function variantFor(EssentialsProduct $product, string $size, ?string $color): ?EssentialsVariant
    {
        $colorId = null;

        if ($product->colors->isNotEmpty()) {
            $match = $product->colors->first(fn ($c) => $color !== null && mb_strtolower($c->name) === mb_strtolower($color));
            if (! $match) {
                return null;
            }
            $colorId = $match->id;
        }

        return $product->variants->first(fn ($v) => $v->size === $size && $v->essentials_color_id === $colorId);
    }

    /** @return array{id: int, name: string, detail: string|null, fee: float}|null */
    public function place(string $method, ?int $zoneId, ?int $pickupId): ?array
    {
        if ($method === 'delivery') {
            $zone = $zoneId ? EssentialsDeliveryZone::where('is_active', true)->find($zoneId) : null;

            return $zone ? ['id' => $zone->id, 'name' => $zone->name, 'detail' => $zone->eta, 'fee' => (float) $zone->fee] : null;
        }

        $point = $pickupId ? EssentialsPickupPoint::where('is_active', true)->find($pickupId) : null;

        return $point
            ? ['id' => $point->id, 'name' => $point->name, 'detail' => trim($point->address.($point->hours ? " · {$point->hours}" : '')), 'fee' => (float) $point->fee]
            : null;
    }

    /** @return Collection<int, string> */
    public static function problemMessages(array $quote): Collection
    {
        return collect($quote['lines'])
            ->filter(fn ($l) => $l['problem'] !== null)
            ->map(fn ($l) => match ($l['problem']) {
                'removed' => ($l['name'] ?? 'An item').' is no longer available in that size or colour.',
                'sold_out' => "{$l['name']} ({$l['size']}) has sold out.",
                default => "Only {$l['available']} of {$l['name']} ({$l['size']}) left.",
            })
            ->values();
    }
}
