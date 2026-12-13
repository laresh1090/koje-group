<?php

namespace App\Console\Commands;

use App\Mail\EventRegistrationFollowUp;
use App\Models\EventRegistration;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Mail;

class SendEventFollowUps extends Command
{
    protected $signature = 'events:send-followups';

    protected $description = 'Queue follow-up/reminder emails for registrants of events starting within the configured lead time.';

    public function handle(): int
    {
        $daysBefore = (int) config('app.event_followup_days_before', 2);
        $windowEnd = now()->addDays($daysBefore);

        $registrations = EventRegistration::query()
            ->whereNull('followup_email_sent_at')
            ->whereHas('event', function ($q) use ($windowEnd) {
                $q->where('is_published', true)
                    ->where('starts_at', '>=', now())
                    ->where('starts_at', '<=', $windowEnd);
            })
            ->with('event')
            ->get();

        if ($registrations->isEmpty()) {
            $this->info('No follow-up emails to send.');

            return self::SUCCESS;
        }

        foreach ($registrations as $registration) {
            Mail::to($registration->email)->queue(
                new EventRegistrationFollowUp($registration)
            );
            $registration->forceFill(['followup_email_sent_at' => now()])->save();
        }

        $this->info("Queued {$registrations->count()} follow-up email(s).");

        return self::SUCCESS;
    }
}
