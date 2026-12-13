<?php

namespace App\Console\Commands;

use App\Mail\DonationQuestionnaireInvite;
use App\Models\EventDonation;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Mail;

/**
 * Invites donors to fill in the follow-up questionnaire.
 *
 * Idempotent per donation, using the same claim-then-send ordering as
 * SendEventLifecycleEmails: questionnaire_invited_at is written FIRST and only
 * for rows where it is still null, so two overlapping sweeps cannot both send.
 * Preserve that ordering — swapping it reintroduces double-sends under
 * concurrency.
 */
class SendQuestionnaireInvites extends Command
{
    protected $signature = 'donations:send-questionnaire-invites {--dry : List what would send without sending}';

    protected $description = 'Email donors the follow-up questionnaire once their donation has aged.';

    public function handle(): int
    {
        $delayHours = (int) config('questionnaire.invite_delay_hours');
        $cutoff = now()->subHours($delayHours);

        $donations = EventDonation::query()
            ->whereNull('questionnaire_invited_at')
            ->where('status', '!=', EventDonation::STATUS_VOID)
            ->where('created_at', '<=', $cutoff)
            ->with('event')
            ->get();

        $sent = 0;

        foreach ($donations as $donation) {
            if ($this->option('dry')) {
                $this->line("would invite {$donation->email} (donation #{$donation->id})");
                $sent++;

                continue;
            }

            // Claim first: the guarded update returns 0 if another sweep already
            // took this row, in which case we must not send.
            $claimed = EventDonation::query()
                ->whereKey($donation->id)
                ->whereNull('questionnaire_invited_at')
                ->update(['questionnaire_invited_at' => now()]);

            if ($claimed === 0) {
                continue;
            }

            Mail::to($donation->email)->queue(new DonationQuestionnaireInvite($donation));
            $sent++;
        }

        $this->info($this->option('dry')
            ? "{$sent} invite(s) would be sent."
            : "{$sent} invite(s) queued.");

        return self::SUCCESS;
    }
}
