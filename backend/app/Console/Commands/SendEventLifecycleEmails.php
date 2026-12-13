<?php

namespace App\Console\Commands;

use App\Mail\EventLifecycleEmail;
use App\Models\Event;
use App\Models\EventEmailLog;
use App\Models\EventRegistration;
use App\Services\ScheduleResolver;
use Illuminate\Console\Command;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\Mail;

/**
 * Drives the multi-touch event follow-up sequence. For each registrant of a
 * published event, queues whichever lifecycle emails are now due according to
 * the resolved schedule (per-event override, else global default). Idempotent
 * per (registration, type) via the event_email_logs table.
 */
class SendEventLifecycleEmails extends Command
{
    protected $signature = 'events:send-lifecycle {--dry : List what would be sent without sending}';

    protected $description = 'Queue due multi-touch lifecycle emails for event registrants based on the configured schedule.';

    public function handle(ScheduleResolver $resolver): int
    {
        $now = now();
        $sent = 0;
        $defaults = $resolver->defaults();

        // Candidate events: published, within a window wide enough to cover
        // every touch (a week before start … a couple days after end).
        $events = Event::query()
            ->where('is_published', true)
            ->where('starts_at', '>=', $now->copy()->subDays(30))
            ->where('starts_at', '<=', $now->copy()->addDays(60))
            ->with('scheduleOverrides')
            ->get();

        foreach ($events as $event) {
            // Work out the schedule once per event, not once per registrant,
            // and skip events where nothing is due yet.
            $due = [];
            foreach ($resolver->forEvent($event, $defaults) as $type => $config) {
                if (! $config->enabled) {
                    continue;
                }

                $fireAt = $config->fireTimeFor($event->starts_at, $event->ends_at);

                if ($now->greaterThanOrEqualTo($fireAt)) {
                    $due[$type] = $fireAt;
                }
            }

            if ($due === []) {
                continue;
            }

            EventRegistration::query()
                ->where('event_id', $event->id)
                ->chunkById(500, function ($registrations) use ($event, $due, $now, &$sent) {
                    // Every touch already logged for this batch, in one query.
                    $logged = EventEmailLog::query()
                        ->whereIn('event_registration_id', $registrations->modelKeys())
                        ->whereIn('type', array_keys($due))
                        ->get(['event_registration_id', 'type'])
                        ->map(fn ($log) => $log->event_registration_id.'|'.$log->type)
                        ->flip();

                    foreach ($registrations as $registration) {
                        $registration->setRelation('event', $event);

                        foreach ($due as $type => $fireAt) {
                            if ($logged->has($registration->id.'|'.$type)) {
                                continue;
                            }

                            if ($this->option('dry')) {
                                $this->line("would send [{$type}] to {$registration->email} for {$event->title} (due {$fireAt->toDateTimeString()})");
                                $sent++;

                                continue;
                            }

                            // Claim the send first (unique constraint prevents
                            // double-send across concurrent workers); only queue
                            // the mail if we won.
                            try {
                                EventEmailLog::create([
                                    'event_registration_id' => $registration->id,
                                    'type' => $type,
                                    'sent_at' => $now,
                                ]);
                            } catch (QueryException) {
                                continue;
                            }

                            Mail::to($registration->email)->queue(new EventLifecycleEmail($registration, $type));
                            $sent++;
                        }
                    }
                });
        }

        $verb = $this->option('dry') ? 'Would queue' : 'Queued';
        $this->info("{$verb} {$sent} lifecycle email(s).");

        return self::SUCCESS;
    }
}
