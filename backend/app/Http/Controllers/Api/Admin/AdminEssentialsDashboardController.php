<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\EssentialsOrder;
use App\Models\EssentialsSetting;
use App\Models\EssentialsVariant;
use App\Models\Payment;
use Carbon\CarbonInterface;
use Illuminate\Http\JsonResponse;

/**
 * The Koje Essentials numbers on the admin dashboard.
 *
 * Money is counted from confirmed payments only (success + verified), and
 * leaves out refunded orders. "Today" and "this month" are Lagos time.
 */
class AdminEssentialsDashboardController extends Controller
{
    private const TZ = 'Africa/Lagos';

    /** How many low-stock rows to send; the counts cover the rest. */
    private const LIST_LIMIT = 50;

    public function __invoke(): JsonResponse
    {
        $now = now(self::TZ);
        $threshold = EssentialsSetting::lowStock();

        $variants = EssentialsVariant::query()
            ->where('stock', '<=', $threshold)
            ->whereHas('product', fn ($q) => $q->where('is_published', true));

        $rows = (clone $variants)
            ->with(['product:id,name,slug', 'color:id,name'])
            ->orderBy('stock')
            ->orderBy('essentials_product_id')
            ->limit(self::LIST_LIMIT)
            ->get()
            ->map(fn (EssentialsVariant $v) => [
                'product' => $v->product->name,
                'slug' => $v->product->slug,
                'color' => $v->color?->name,
                'size' => $v->size,
                'stock' => $v->stock,
            ]);

        return response()->json(['data' => [
            'today' => [
                'orders' => EssentialsOrder::whereBetween('paid_at', $this->range($now->copy()->startOfDay(), $now))->count(),
                'total' => $this->takings($now->copy()->startOfDay(), $now),
            ],
            'month' => [
                'orders' => EssentialsOrder::whereBetween('paid_at', $this->range($now->copy()->startOfMonth(), $now))->count(),
                'total' => $this->takings($now->copy()->startOfMonth(), $now),
            ],
            'to_pack' => EssentialsOrder::where('status', EssentialsOrder::STATUS_PAID)->count(),
            'attention' => EssentialsOrder::where('needs_attention', true)->count(),
            'low_stock_threshold' => $threshold,
            'low_stock' => [
                'out' => (clone $variants)->where('stock', 0)->count(),
                'low' => (clone $variants)->where('stock', '>', 0)->count(),
                'items' => $rows,
            ],
        ]]);
    }

    /** @return array{0: CarbonInterface, 1: CarbonInterface} in UTC, as stored */
    private function range(CarbonInterface $from, CarbonInterface $to): array
    {
        return [$from->copy()->utc(), $to->copy()->utc()];
    }

    private function takings(CarbonInterface $from, CarbonInterface $to): float
    {
        return (float) Payment::query()
            ->where('status', Payment::STATUS_SUCCESS)
            ->whereNotNull('verified_at')
            ->whereBetween('verified_at', $this->range($from, $to))
            ->whereHasMorph('payable', [EssentialsOrder::class], fn ($q) => $q->where('status', '!=', 'refunded'))
            ->sum('amount');
    }
}
