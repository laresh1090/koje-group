<?php

namespace App\Console\Commands;

use App\Jobs\SendCampaign;
use App\Models\Campaign;
use App\Models\CampaignRun;
use App\Models\CampaignRunRecipient;
use App\Models\CampaignTrigger;
use App\Models\CampaignTriggerFire;
use App\Models\Event;
use App\Models\EventDonation;
use App\Models\FormDefinition;
use App\Models\FormSubmission;
use App\Models\NewsletterSubscriber;
use Illuminate\Console\Command;
use Illuminate\Database\QueryException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

/**
 * Evaluates campaign triggers and fires those that are now due.
 *
 * Idempotency: each occurrence has a stable fire_key, claimed by inserting a
 * campaign_trigger_fires row before the run is dispatched. The unique
 * (trigger, fire_key) constraint means a concurrent sweep loses the insert and
 * skips — the same claim-then-send ordering as SendEventLifecycleEmails.
 */
class FireCampaignTriggers extends Command
{
    protected $signature = 'campaigns:fire-triggers {--dry : List what would fire without sending}';

    protected $description = 'Fire campaign triggers whose conditions are now met.';

    public function handle(): int
    {
        $fired = 0;

        $triggers = CampaignTrigger::query()
            ->where('enabled', true)
            ->with(['campaign', 'event'])
            ->get();

        foreach ($triggers as $trigger) {
            $campaign = $trigger->campaign;

            // A paused or deleted campaign fires nothing.
            if (! $campaign || $campaign->is_paused) {
                continue;
            }

            $occurrences = match ($trigger->type) {
                CampaignTrigger::TYPE_EVENT_REGISTRATION => $this->eventOccurrences($trigger),
                CampaignTrigger::TYPE_NEWSLETTER_SIGNUP => $this->signupOccurrences($trigger),
                CampaignTrigger::TYPE_DONATION => $this->donationOccurrences($trigger),
                CampaignTrigger::TYPE_VOLUNTEER_SIGNUP => $this->volunteerOccurrences($trigger),
                default => collect(),
            };

            foreach ($occurrences as $occurrence) {
                if ($trigger->hasFired($occurrence['key'])) {
                    continue;
                }

                if ($occurrence['recipients']->isEmpty()) {
                    continue;
                }

                if ($this->option('dry')) {
                    $this->line("would fire [{$trigger->type}] {$occurrence['key']} → {$occurrence['recipients']->count()} recipient(s)");
                    $fired++;

                    continue;
                }

                // Claim the occurrence before doing any work.
                try {
                    $fire = CampaignTriggerFire::create([
                        'campaign_trigger_id' => $trigger->id,
                        'fire_key' => $occurrence['key'],
                        'fired_at' => now(),
                    ]);
                } catch (QueryException) {
                    continue; // another sweep claimed it
                }

                $run = $campaign->runs()->create([
                    'status' => CampaignRun::STATUS_QUEUED,
                    'scheduled_for' => null,
                ]);

                $this->seedRecipients($run, $occurrence['recipients']);

                $fire->update(['campaign_run_id' => $run->id]);

                SendCampaign::dispatch($campaign->fresh(), $run->fresh());
                $fired++;
            }
        }

        $verb = $this->option('dry') ? 'Would fire' : 'Fired';
        $this->info("{$verb} {$fired} trigger occurrence(s).");

        return self::SUCCESS;
    }

    /**
     * Occurrences for an event_registration trigger: one per matching event whose
     * offset moment has passed, addressed to that event's registrants.
     *
     * @return Collection<int, array{key: string, recipients: Collection<int, array{email: string, name: string|null}>}>
     */
    private function eventOccurrences(CampaignTrigger $trigger): Collection
    {
        $now = now();

        $events = Event::query()
            ->where('is_published', true)
            ->when($trigger->event_id, fn ($q) => $q->where('id', $trigger->event_id))
            // Bound the scan the same way the lifecycle sweep does.
            ->whereNotNull('starts_at')
            ->where('starts_at', '>=', $now->copy()->subDays(60))
            ->where('starts_at', '<=', $now->copy()->addDays(90))
            ->get();

        // Decide which events are due and not yet fired BEFORE loading anyone:
        // an event that fired weeks ago stays in the window and would otherwise
        // have its whole guest list reloaded every hour.
        return $events
            ->filter(function (Event $event) use ($trigger, $now) {
                $fireAt = $trigger->fireTimeFor($event->starts_at, $event->ends_at);

                return $now->greaterThanOrEqualTo($fireAt)
                    && ! $trigger->hasFired('event:'.$event->id);
            })
            ->map(fn (Event $event) => [
                'key' => 'event:'.$event->id,
                'recipients' => $this->uniqueByEmail(
                    $event->registrations()->get(['email', 'name'])
                        ->map(fn ($r) => ['email' => $r->email, 'name' => $r->name])
                ),
            ])
            ->values();
    }

    /**
     * Occurrences for a newsletter_signup trigger: a single daily batch of
     * subscribers who joined offset_days ago, so a "welcome +3 days" drip reaches
     * each cohort once.
     *
     * @return Collection<int, array{key: string, recipients: Collection<int, array{email: string, name: string|null}>}>
     */
    private function signupOccurrences(CampaignTrigger $trigger): Collection
    {
        $now = now();

        // The cohort that signed up offset_days ago (direction is always "after"
        // a signup; "before" is meaningless here).
        $cohortDate = $now->copy()->subDays((int) $trigger->offset_days)->toDateString();

        // Only fire once the configured time-of-day has passed today.
        [$h, $m, $s] = array_pad(explode(':', (string) $trigger->time_of_day), 3, 0);
        if ($now->lessThan($now->copy()->setTime((int) $h, (int) $m, (int) $s))) {
            return collect();
        }

        $recipients = NewsletterSubscriber::query()
            ->whereNull('unsubscribed_at')
            ->whereBetween('created_at', $this->dayRange($cohortDate))
            ->get(['email', 'name'])
            ->map(fn ($s) => ['email' => $s->email, 'name' => $s->name]);

        $recipients = $this->uniqueByEmail($recipients);

        return collect([[
            'key' => 'signups:'.$cohortDate,
            'recipients' => $recipients,
        ]]);
    }

    /**
     * Donors who gave offset_days ago. Donor retargeting with no accounts
     * involved — the audience is derived from app state, which is the whole
     * reason logins can be deferred.
     *
     * @return Collection<int, array{key: string, recipients: Collection<int, array{email: string, name: string|null}>}>
     */
    private function donationOccurrences(CampaignTrigger $trigger): Collection
    {
        $cohortDate = $this->dueCohortDate($trigger);

        if ($cohortDate === null) {
            return collect();
        }

        $recipients = EventDonation::query()
            ->where('status', '!=', EventDonation::STATUS_VOID)
            ->when($trigger->event_id, fn ($q) => $q->where('event_id', $trigger->event_id))
            ->whereBetween('created_at', $this->dayRange($cohortDate))
            ->get(['email', 'name'])
            ->map(fn ($d) => ['email' => $d->email, 'name' => $d->name]);

        $recipients = $this->uniqueByEmail($recipients);

        return collect([[
            'key' => 'donations:'.($trigger->event_id ?? 'all').':'.$cohortDate,
            'recipients' => $recipients,
        ]]);
    }

    /**
     * People who applied to volunteer offset_days ago.
     *
     * @return Collection<int, array{key: string, recipients: Collection<int, array{email: string, name: string|null}>}>
     */
    private function volunteerOccurrences(CampaignTrigger $trigger): Collection
    {
        $cohortDate = $this->dueCohortDate($trigger);

        if ($cohortDate === null) {
            return collect();
        }

        // Applications are responses to the admin-editable volunteer form, so
        // the cohort comes from form_submissions — the old table is no longer
        // written to and reading it would retarget nobody.
        $recipients = FormSubmission::query()
            ->whereHas('form', fn ($q) => $q->where('key', FormDefinition::KEY_VOLUNTEER))
            ->where('status', '!=', FormSubmission::STATUS_DECLINED)
            ->when($trigger->event_id, fn ($q) => $q->where('event_id', $trigger->event_id))
            ->whereBetween('created_at', $this->dayRange($cohortDate))
            ->get()
            ->map(fn ($v) => ['email' => $v->email, 'name' => $v->full_name])
            ->filter(fn ($r) => filled($r['email']));

        $recipients = $this->uniqueByEmail($recipients);

        return collect([[
            'key' => 'volunteers:'.($trigger->event_id ?? 'all').':'.$cohortDate,
            'recipients' => $recipients,
        ]]);
    }

    /**
     * The signup date whose cohort is due now, or null if the configured
     * time-of-day has not yet passed today.
     *
     * Shared by the donation and volunteer triggers, which both count forward
     * from when the record was created ("before" is meaningless for those).
     */
    private function dueCohortDate(CampaignTrigger $trigger): ?string
    {
        $now = now();

        [$h, $m, $s] = array_pad(explode(':', (string) $trigger->time_of_day), 3, 0);

        if ($now->lessThan($now->copy()->setTime((int) $h, (int) $m, (int) $s))) {
            return null;
        }

        return $now->copy()->subDays((int) $trigger->offset_days)->toDateString();
    }

    /**
     * Start and end of a calendar day, for whereBetween. Unlike whereDate,
     * which wraps the column in DATE() and forces a full scan, a plain range
     * can use an index on created_at.
     *
     * @return array{0: Carbon, 1: Carbon}
     */
    private function dayRange(string $date): array
    {
        $day = Carbon::parse($date);

        return [$day->copy()->startOfDay(), $day->copy()->endOfDay()];
    }

    /**
     * Drop repeat addresses, ignoring case. The run's unique index on
     * (campaign_run_id, email) ignores case under MySQL's default collation,
     * so "Ada@x.com" and "ada@x.com" would fail the whole insert after the
     * occurrence was already claimed, losing the send.
     *
     * @param  Collection<int, array{email: string, name: string|null}>  $recipients
     * @return Collection<int, array{email: string, name: string|null}>
     */
    private function uniqueByEmail(Collection $recipients): Collection
    {
        return $recipients
            ->unique(fn ($r) => mb_strtolower(trim((string) $r['email'])))
            ->values();
    }

    /**
     * @param  Collection<int, array{email: string, name: string|null}>  $recipients
     */
    private function seedRecipients(CampaignRun $run, Collection $recipients): void
    {
        $now = now();

        $rows = $recipients->map(fn ($r) => [
            'campaign_run_id' => $run->id,
            'email' => $r['email'],
            'name' => $r['name'],
            'status' => CampaignRunRecipient::STATUS_PENDING,
            'created_at' => $now,
            'updated_at' => $now,
        ])->all();

        foreach (array_chunk($rows, 500) as $chunk) {
            CampaignRunRecipient::insert($chunk);
        }

        $run->update(['recipient_count' => $run->recipients()->count()]);
    }
}
