<?php

namespace App\Console\Commands;

use App\Mail\SupporterAccountInvite;
use App\Models\EventDonation;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Mail;

/**
 * Invites donors to create an account, after they have already given.
 *
 * Deliberately AFTER the fact: putting a signup in front of a donation costs
 * donations. The donor record exists either way; the account is upside.
 *
 * Same claim-then-send ordering as the other scheduled mail — account_invited_at
 * is written by a guarded update first, so overlapping sweeps cannot double-send.
 */
class SendSupporterAccountInvites extends Command
{
    protected $signature = 'supporters:send-account-invites {--dry : List what would send without sending}';

    protected $description = 'Invite donors without an account to create one.';

    public function handle(): int
    {
        $donations = EventDonation::query()
            ->whereNull('account_invited_at')
            ->whereNull('user_id')
            ->whereNotNull('questionnaire_invited_at')
            ->where('status', '!=', EventDonation::STATUS_VOID)
            ->get();

        $sent = 0;

        foreach ($donations as $donation) {
            // Someone who already has an account needs no invitation.
            if (User::where('email', $donation->email)->exists()) {
                $donation->forceFill(['account_invited_at' => now()])->save();

                continue;
            }

            if ($this->option('dry')) {
                $this->line("would invite {$donation->email}");
                $sent++;

                continue;
            }

            $claimed = EventDonation::query()
                ->whereKey($donation->id)
                ->whereNull('account_invited_at')
                ->update(['account_invited_at' => now()]);

            if ($claimed === 0) {
                continue;
            }

            Mail::to($donation->email)->queue(new SupporterAccountInvite($donation));
            $sent++;
        }

        $this->info($this->option('dry')
            ? "{$sent} invite(s) would be sent."
            : "{$sent} invite(s) queued.");

        return self::SUCCESS;
    }
}
