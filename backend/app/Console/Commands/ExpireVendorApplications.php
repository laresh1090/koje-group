<?php

namespace App\Console\Commands;

use App\Models\Payment;
use App\Models\VendorApplication;
use App\Models\VendorApplicationEvent;
use App\Services\VendorApplicationStateMachine;
use Illuminate\Console\Command;

/**
 * Release stalls held by vendors who never paid.
 *
 * Without this, "accepted but never paid" holds a stall forever and the waitlist
 * is decorative. Expiring is what makes the payment deadline mean anything.
 *
 * The slot is freed automatically: `expired` is simply not in
 * VendorApplication::STATUSES_HOLDING_A_SLOT, so capacity recalculates with no
 * separate bookkeeping to get out of step.
 */
class ExpireVendorApplications extends Command
{
    protected $signature = 'vendors:expire-unpaid
                            {--dry : List what would expire without changing anything}';

    protected $description = 'Expire accepted vendor applications whose payment deadline has passed';

    public function handle(VendorApplicationStateMachine $machine): int
    {
        $dry = (bool) $this->option('dry');

        $applications = $machine->overdueQuery()
            ->with(['profile', 'event'])
            ->get()
            // Someone in the middle of checking out must not be expired out from
            // under themselves. A pending payment started in the last half hour
            // means a browser is probably sitting on the provider's page.
            ->reject(fn (VendorApplication $a) => $this->isMidCheckout($a));

        if ($applications->isEmpty()) {
            $this->info('Nothing to expire.');

            return self::SUCCESS;
        }

        foreach ($applications as $application) {
            $label = ($application->profile?->business_name ?? 'Unknown')
                .' — '.($application->event?->title ?? 'Unknown event');

            if ($dry) {
                $this->line("Would expire: {$label} (due {$application->payment_due_at?->toDateString()})");

                continue;
            }

            $machine->transition(
                $application,
                VendorApplication::STATUS_EXPIRED,
                actorType: VendorApplicationEvent::ACTOR_SYSTEM,
                note: 'Payment deadline passed.',
            );

            $this->line("Expired: {$label}");
        }

        $this->info(($dry ? 'Would expire ' : 'Expired ').$applications->count().' application(s).');

        return self::SUCCESS;
    }

    /**
     * Whether a payment attempt is probably still open in someone's browser.
     */
    protected function isMidCheckout(VendorApplication $application): bool
    {
        return Payment::query()
            ->where('payable_type', $application->getMorphClass())
            ->where('payable_id', $application->id)
            ->where('status', Payment::STATUS_PENDING)
            ->where('created_at', '>', now()->subMinutes(30))
            ->exists();
    }
}
