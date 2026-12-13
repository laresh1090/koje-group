<?php

namespace App\Console\Commands;

use App\Models\EssentialsOrder;
use App\Models\EssentialsSetting;
use App\Models\Payment;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/**
 * Cancel Koje Essentials orders that were never paid.
 *
 * Only `pending_payment` orders older than the cut-off are touched. Stock is
 * taken on payment, so nothing needs giving back. If the money does still
 * arrive later, EssentialsPaymentService accepts it and flags the order.
 */
class CancelUnpaidEssentialsOrders extends Command
{
    protected $signature = 'essentials:cancel-unpaid {--hours= : Override the cut-off (default: the Store Settings value)} {--dry : List what would be cancelled}';

    protected $description = 'Cancel Koje Essentials orders left unpaid past the cut-off';

    public function handle(): int
    {
        $hours = (int) ($this->option('hours') ?: EssentialsSetting::abandonAfterHours());

        $orders = EssentialsOrder::where('status', EssentialsOrder::STATUS_PENDING)
            ->where('created_at', '<', now()->subHours($hours))
            ->get();

        foreach ($orders as $order) {
            if ($this->option('dry')) {
                $this->line("Would cancel {$order->reference} ({$order->email}, placed {$order->created_at})");

                continue;
            }

            DB::transaction(function () use ($order, $hours) {
                // Re-read under lock: a payment may have settled it a moment ago.
                $fresh = EssentialsOrder::whereKey($order->id)->lockForUpdate()->first();
                if (! $fresh || $fresh->status !== EssentialsOrder::STATUS_PENDING) {
                    return;
                }

                $fresh->update(['status' => EssentialsOrder::STATUS_CANCELLED, 'cancelled_at' => now()]);
                $fresh->payments()->where('status', Payment::STATUS_PENDING)->update(['status' => Payment::STATUS_ABANDONED]);
                $fresh->logStatus(EssentialsOrder::STATUS_PENDING, EssentialsOrder::STATUS_CANCELLED, "Not paid within {$hours} hours.");
            });
        }

        $this->info(($this->option('dry') ? 'Would cancel ' : 'Cancelled ').$orders->count().' unpaid order(s).');

        return self::SUCCESS;
    }
}
