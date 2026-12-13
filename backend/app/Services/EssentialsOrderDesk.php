<?php

namespace App\Services;

use App\Models\EssentialsDiscount;
use App\Models\EssentialsDiscountRedemption;
use App\Models\EssentialsOrder;
use App\Models\EssentialsVariant;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Staff moving an order along: Paid → Packed → Shipped/Ready → Delivered/
 * Collected, or Cancelled/Refunded. Each move is checked against
 * EssentialsOrder::NEXT, stamped, written to history and emailed.
 */
class EssentialsOrderDesk
{
    private const STAMPS = [
        'paid' => null,
        'packed' => 'packed_at',
        'shipped' => 'dispatched_at',
        'ready' => 'dispatched_at',
        'delivered' => 'completed_at',
        'collected' => 'completed_at',
        'cancelled' => 'cancelled_at',
        'refunded' => 'refunded_at',
    ];

    public function __construct(protected EssentialsOrderMailer $mailer) {}

    /**
     * @param  bool  $restock  on cancel/refund, put what this order took back on the shelf
     */
    public function move(EssentialsOrder $order, string $to, ?string $note, bool $restock, ?int $userId): EssentialsOrder
    {
        return DB::transaction(function () use ($order, $to, $note, $restock, $userId) {
            $order = EssentialsOrder::whereKey($order->id)->lockForUpdate()->firstOrFail();
            $from = $order->status;

            if (! in_array($to, $order->nextStatuses(), true)) {
                throw ValidationException::withMessages([
                    'status' => 'An order that is "'.EssentialsOrder::STATUSES[$from].'" can\'t be moved to "'.(EssentialsOrder::STATUSES[$to] ?? $to).'".',
                ]);
            }

            $changes = ['status' => $to];
            if ($stamp = self::STAMPS[$to] ?? null) {
                $changes[$stamp] = now();
            }
            $order->update($changes);

            $notes = array_filter([$note]);
            if (in_array($to, ['cancelled', 'refunded'], true) && $restock) {
                $returned = $this->restock($order);
                if ($returned > 0) {
                    $notes[] = "{$returned} item(s) put back in stock.";
                }
            }

            if (in_array($to, ['cancelled', 'refunded'], true) && $this->releaseCode($order)) {
                $notes[] = "Code {$order->discount_code} given back.";
            }

            $order->logStatus($from, $to, $notes ? implode(' ', $notes) : null, $userId);
            $this->mailer->forStatus($order, $to);

            return $order;
        });
    }

    /** A cancelled or refunded order no longer counts against its code's limits. */
    protected function releaseCode(EssentialsOrder $order): bool
    {
        $redemption = EssentialsDiscountRedemption::where('essentials_order_id', $order->id)->first();
        if (! $redemption) {
            return false;
        }

        EssentialsDiscount::whereKey($redemption->essentials_discount_id)->where('uses', '>', 0)->decrement('uses');
        $redemption->delete();

        return true;
    }

    /** Give back what payment took. Zeroes qty_taken so it can't happen twice. */
    protected function restock(EssentialsOrder $order): int
    {
        $items = $order->items()->where('qty_taken', '>', 0)->get();
        $variants = EssentialsVariant::whereIn('id', $items->pluck('essentials_variant_id')->filter())
            ->lockForUpdate()->get()->keyBy('id');

        $returned = 0;
        foreach ($items as $item) {
            if ($variant = $variants->get($item->essentials_variant_id)) {
                $variant->increment('stock', $item->qty_taken);
                $returned += $item->qty_taken;
            }
            $item->update(['qty_taken' => 0]);
        }

        return $returned;
    }
}
