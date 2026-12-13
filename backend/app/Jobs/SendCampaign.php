<?php

namespace App\Jobs;

use App\Mail\CampaignEmail;
use App\Mail\CampaignRunSummary;
use App\Models\Campaign;
use App\Models\CampaignRun;
use App\Models\CampaignRunRecipient;
use App\Models\NewsletterSubscriber;
use App\Services\SupporterAudienceResolver;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Throwable;

/**
 * Dispatches one run of a campaign to every pending recipient, one email at a
 * time, with per-recipient status tracking so it is safe to re-run (only pending
 * recipients are (re)sent). Suppresses recipients who have unsubscribed.
 *
 * Sends are recorded against a CampaignRun rather than the campaign itself, so a
 * recurring campaign gets per-cycle counts instead of one running total. The
 * campaign row mirrors its latest run for the list/detail UI.
 */
class SendCampaign implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    // One job sends at most $batchSize people, then queues the next batch.
    // That keeps each job far inside the queue's retry_after, however big the
    // list, so a long campaign is never handed to a second worker mid-send.
    public int $timeout = 900;

    public static int $batchSize = 500;

    public function __construct(public Campaign $campaign, public ?CampaignRun $run = null) {}

    public function handle(): void
    {
        $campaign = $this->campaign->fresh();
        if (! $campaign) {
            return;
        }

        // Resolve (or create) the run this job is sending. A caller that did not
        // supply one — e.g. an admin pressing Send — gets a fresh run.
        $run = $this->run?->fresh() ?? $this->startRun($campaign);

        if ($run->status === CampaignRun::STATUS_SENT) {
            return;
        }

        $run->update([
            'status' => CampaignRun::STATUS_SENDING,
            'started_at' => $run->started_at ?? now(),
        ]);
        $campaign->update(['status' => Campaign::STATUS_SENDING]);

        $processed = 0;

        $run->recipients()
            ->where('status', CampaignRunRecipient::STATUS_PENDING)
            ->chunkById(min(200, self::$batchSize), function ($recipients) use ($campaign, &$processed) {
                // Subscriber state for THIS chunk only. Reading the whole table
                // up front cost hundreds of MB at scale and would OOM the
                // worker; 200 rows is a bounded lookup no matter how many
                // subscribers exist.
                $subscribers = NewsletterSubscriber::query()
                    ->whereIn('email', $recipients->pluck('email'))
                    ->get(['email', 'token', 'unsubscribed_at']);

                $unsubscribed = $subscribers
                    ->whereNotNull('unsubscribed_at')
                    ->pluck('email')
                    ->map(fn ($e) => strtolower($e))
                    ->flip();

                $tokens = $subscribers->pluck('token', 'email');

                foreach ($recipients as $recipient) {
                    // Claim before sending. If the queue hands this job to a
                    // second worker (a crash, or retry_after shorter than the
                    // send), only the copy that wins the claim sends.
                    $claimed = CampaignRunRecipient::whereKey($recipient->id)
                        ->where('status', CampaignRunRecipient::STATUS_PENDING)
                        ->update(['status' => CampaignRunRecipient::STATUS_SENDING]);

                    if ($claimed === 0) {
                        continue;
                    }

                    if ($unsubscribed->has(strtolower($recipient->email))) {
                        $recipient->update([
                            'status' => CampaignRunRecipient::STATUS_FAILED,
                            'error' => 'unsubscribed',
                        ]);

                        continue;
                    }

                    $unsubscribeUrl = null;
                    if ($token = $tokens[$recipient->email] ?? null) {
                        $unsubscribeUrl = rtrim(config('app.url'), '/').'/newsletter/unsubscribe/'.$token;
                    }

                    try {
                        // sendNow (not send/queue): the CampaignEmail is
                        // ShouldQueue, but we are already inside a queued job and
                        // want it delivered synchronously here so per-recipient
                        // status is accurate.
                        Mail::to($recipient->email)->sendNow(
                            new CampaignEmail($campaign, $recipient, $unsubscribeUrl)
                        );
                        $recipient->update([
                            'status' => CampaignRunRecipient::STATUS_SENT,
                            'sent_at' => now(),
                            'error' => null,
                        ]);
                    } catch (Throwable $e) {
                        $recipient->update([
                            'status' => CampaignRunRecipient::STATUS_FAILED,
                            'error' => mb_substr($e->getMessage(), 0, 250),
                        ]);
                    }
                }

                // Stop once this job's share is done; the next batch picks up
                // whatever is still pending.
                $processed += $recipients->count();

                return $processed < self::$batchSize;
            });

        if ($run->recipients()->where('status', CampaignRunRecipient::STATUS_PENDING)->exists()) {
            self::dispatch($campaign, $run);

            return;
        }

        $this->finalise($campaign, $run);
    }

    /**
     * Materialise a run and copy the campaign's audience into its ledger.
     *
     * Newsletter and supporter audiences are re-snapshotted per run when the
     * campaign recurs, so each cycle reaches people who joined since the last
     * one. Uploaded lists are static and reused as-is. See seedRunRecipients.
     */
    private function startRun(Campaign $campaign): CampaignRun
    {
        $run = $campaign->runs()->create([
            'status' => CampaignRun::STATUS_QUEUED,
            'scheduled_for' => $campaign->scheduled_at,
            'started_at' => now(),
        ]);

        self::seedRunRecipients($campaign, $run);

        return $run->fresh();
    }

    /**
     * Copy the campaign's audience into a run's ledger. Shared with the
     * schedulers so every path materialises recipients the same way.
     *
     * A *recurring* newsletter campaign re-snapshots subscribers each cycle —
     * that is the point of a digest: people who joined since the last send must
     * receive it. Recurring supporter audiences re-snapshot for the same
     * reason: people volunteer and donate between cycles, and the whole point
     * of the list is to reach all of them. A one-shot campaign uses the list
     * stored at creation, so the admin sends to exactly the audience they
     * reviewed. Uploaded lists are always static. Unsubscribes are suppressed
     * at send time either way.
     */
    public static function seedRunRecipients(Campaign $campaign, CampaignRun $run): void
    {
        $now = now();

        $isSupporterAudience = in_array($campaign->audience, Campaign::SUPPORTER_AUDIENCES, true);

        $reSnapshot = $campaign->isRecurring()
            && ($campaign->audience === Campaign::AUDIENCE_NEWSLETTER || $isSupporterAudience);

        if ($reSnapshot && $isSupporterAudience) {
            $rows = app(SupporterAudienceResolver::class)
                // The event scopes the vendor audiences; it is null for every
                // other audience and simply ignored there.
                ->resolve($campaign->audience, $campaign->event_id)
                ->map(fn (array $person) => [
                    'campaign_run_id' => $run->id,
                    'email' => $person['email'],
                    'name' => $person['name'],
                    'status' => CampaignRunRecipient::STATUS_PENDING,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);

            foreach ($rows->chunk(500) as $chunk) {
                CampaignRunRecipient::insert($chunk->all());
            }
        } elseif ($reSnapshot) {
            NewsletterSubscriber::whereNull('unsubscribed_at')
                ->select('id', 'email', 'name')
                ->chunkById(500, function ($subscribers) use ($run, $now) {
                    $rows = $subscribers->map(fn ($s) => [
                        'campaign_run_id' => $run->id,
                        'email' => $s->email,
                        'name' => $s->name,
                        'status' => CampaignRunRecipient::STATUS_PENDING,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ])->all();

                    CampaignRunRecipient::insert($rows);
                });
        } else {
            $campaign->recipients()
                ->select('id', 'email', 'name')
                ->chunkById(500, function ($recipients) use ($run, $now) {
                    $rows = $recipients->map(fn ($r) => [
                        'campaign_run_id' => $run->id,
                        'email' => $r->email,
                        'name' => $r->name,
                        'status' => CampaignRunRecipient::STATUS_PENDING,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ])->all();

                    CampaignRunRecipient::insert($rows);
                });
        }

        $run->update(['recipient_count' => $run->recipients()->count()]);
    }

    /**
     * Close out the run, mirror its counts onto the campaign, and schedule the
     * next occurrence when the campaign recurs.
     */
    private function finalise(Campaign $campaign, CampaignRun $run): void
    {
        // Only one copy of the job may close the run; a second would bump
        // runs_count twice and schedule the next occurrence twice.
        $closed = CampaignRun::whereKey($run->id)
            ->where('status', '!=', CampaignRun::STATUS_SENT)
            ->update(['status' => CampaignRun::STATUS_SENT, 'sent_at' => now()]);

        if ($closed === 0) {
            return;
        }

        // A row still "sending" here was claimed by a worker that died
        // mid-send. Whether that mail left is unknown; report it rather than
        // resend it.
        $run->recipients()
            ->where('status', CampaignRunRecipient::STATUS_SENDING)
            ->update([
                'status' => CampaignRunRecipient::STATUS_FAILED,
                'error' => 'interrupted',
            ]);

        $sent = $run->recipients()->where('status', CampaignRunRecipient::STATUS_SENT)->count();
        $failed = $run->recipients()->where('status', CampaignRunRecipient::STATUS_FAILED)->count();

        $run->update([
            'sent_count' => $sent,
            'failed_count' => $failed,
            'status' => CampaignRun::STATUS_SENT,
            'sent_at' => now(),
        ]);

        $campaign->increment('runs_count');
        $campaign->refresh();

        $next = $campaign->isRecurring() && ! $campaign->recurrenceExhausted()
            ? $campaign->nextOccurrenceAfter(Carbon::instance(now()))
            : null;

        // A trigger-driven campaign is never "finished": it stays a live template
        // that fires again whenever another occurrence matches. Parking it on
        // "sent" would freeze it (isEditable() would be false) and read as done.
        $isTriggered = $campaign->triggers()->where('enabled', true)->exists();

        $status = match (true) {
            $next !== null => Campaign::STATUS_SCHEDULED,
            $isTriggered => Campaign::STATUS_DRAFT,
            default => Campaign::STATUS_SENT,
        };

        $campaign->update([
            'sent_count' => $sent,
            'failed_count' => $failed,
            'recipient_count' => $run->recipient_count,
            'sent_at' => now(),
            'status' => $status,
            'scheduled_at' => $next,
        ]);

        $this->notifyInternalRecipients($campaign, $run->fresh());
    }

    /**
     * One digest per run to the internal team.
     *
     * Campaign sends are excluded from the global BCC (BccInternalRecipients)
     * because this job sends one message per recipient — BCC'ing those would
     * put a copy per recipient in each internal inbox and trip provider rate
     * limits. This summary carries the same information in one message.
     */
    private function notifyInternalRecipients(Campaign $campaign, CampaignRun $run): void
    {
        $addresses = config('mail.internal_bcc');

        if (empty($addresses)) {
            return;
        }

        // queue(), not sendNow(): unlike the per-recipient sends there is no
        // per-address status to record, and a mail failure here must not fail
        // the run that has already been delivered and marked sent.
        try {
            Mail::to($addresses)->queue(new CampaignRunSummary($campaign, $run));
        } catch (Throwable $e) {
            Log::warning('Campaign run summary could not be queued', [
                'campaign_id' => $campaign->id,
                'run_id' => $run->id,
                'error' => $e->getMessage(),
            ]);
        }
    }

    public function failed(Throwable $exception): void
    {
        // An admin "Send" passes no run; the one this job opened is the
        // campaign's latest.
        $run = $this->run ?? $this->campaign->runs()->latest('id')->first();

        $run?->update(['status' => CampaignRun::STATUS_FAILED]);
        $this->campaign->update(['status' => Campaign::STATUS_FAILED]);
    }
}
