<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Api\Admin\Concerns\PaginatesAdminLists;
use App\Http\Controllers\Controller;
use App\Jobs\SendCampaign;
use App\Mail\CampaignEmail;
use App\Models\Campaign;
use App\Models\CampaignRecipient;
use App\Models\CampaignTrigger;
use App\Models\NewsletterSubscriber;
use App\Services\RecipientListParser;
use App\Services\SupporterAudienceResolver;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class AdminCampaignController extends Controller
{
    use PaginatesAdminLists;

    public function index(): JsonResponse
    {
        $campaigns = Campaign::withCount('recipients')
            ->latest()
            ->paginate(self::PER_PAGE);

        return response()->json($campaigns);
    }

    public function show(Campaign $campaign): JsonResponse
    {
        $campaign->loadCount([
            'recipients',
            'recipients as sent_recipients_count' => fn ($q) => $q->where('status', CampaignRecipient::STATUS_SENT),
            'recipients as failed_recipients_count' => fn ($q) => $q->where('status', CampaignRecipient::STATUS_FAILED),
        ]);

        $campaign->load(['triggers.event:id,title,slug']);

        // Recent send history, newest first — a recurring campaign has one row
        // per cycle, a one-shot exactly one.
        $runs = $campaign->runs()->latest('id')->limit(20)->get();

        return response()->json([
            'data' => $campaign,
            'runs' => $runs,
            'recurrence_summary' => $campaign->recurrenceSummary(),
        ]);
    }

    /**
     * Set or clear the recurrence rule. Passing recurrence=none returns the
     * campaign to a one-shot send.
     */
    public function recurrence(Request $request, Campaign $campaign): JsonResponse
    {
        abort_unless($campaign->isEditable(), 422, 'Only draft or scheduled campaigns can be made recurring.');

        $data = $request->validate([
            'recurrence' => ['required', Rule::in(Campaign::RECURRENCES)],
            'recurrence_time' => ['nullable', 'date_format:H:i,H:i:s'],
            'recurrence_weekday' => ['nullable', 'integer', 'between:0,6'],
            'recurrence_day_of_month' => ['nullable', 'integer', 'between:1,28'],
            'recurrence_ends_at' => ['nullable', 'date', 'after:now'],
            'max_runs' => ['nullable', 'integer', 'min:1'],
        ]);

        $isRecurring = $data['recurrence'] !== Campaign::RECURRENCE_NONE;

        if ($isRecurring) {
            abort_if($campaign->recipient_count < 1, 422, 'Add recipients before making this campaign recurring.');
        }

        $campaign->fill([
            'recurrence' => $data['recurrence'],
            'recurrence_time' => $data['recurrence_time'] ?? '09:00:00',
            'recurrence_weekday' => $data['recurrence_weekday'] ?? null,
            'recurrence_day_of_month' => $data['recurrence_day_of_month'] ?? null,
            'recurrence_ends_at' => $data['recurrence_ends_at'] ?? null,
            'max_runs' => $data['max_runs'] ?? null,
        ]);

        if ($isRecurring) {
            // Hold the first occurrence so the sweep picks it up.
            $next = $campaign->nextOccurrenceAfter(now());
            abort_if($next === null, 422, 'That recurrence rule produces no future send.');

            $campaign->fill([
                'scheduled_at' => $next,
                'status' => Campaign::STATUS_SCHEDULED,
            ]);
        } else {
            $campaign->fill([
                'scheduled_at' => null,
                'status' => Campaign::STATUS_DRAFT,
            ]);
        }

        $campaign->save();

        return response()->json([
            'data' => $campaign->fresh(),
            'recurrence_summary' => $campaign->recurrenceSummary(),
        ]);
    }

    /**
     * Pause or resume a recurring campaign without losing its history.
     */
    public function pause(Request $request, Campaign $campaign): JsonResponse
    {
        $data = $request->validate(['is_paused' => ['required', 'boolean']]);

        $campaign->update(['is_paused' => $data['is_paused']]);

        // Resuming a campaign whose stored time has passed would fire instantly;
        // roll it forward to the next occurrence instead.
        if (! $data['is_paused'] && $campaign->isRecurring()) {
            $stale = $campaign->scheduled_at === null
                || $campaign->scheduled_at->lessThan(now());

            if ($stale) {
                $campaign->update(['scheduled_at' => $campaign->nextOccurrenceAfter(now())]);
            }
        }

        return response()->json(['data' => $campaign->fresh()]);
    }

    public function store(Request $request, SupporterAudienceResolver $audiences): JsonResponse
    {
        $data = $request->validate([
            'subject' => ['required', 'string', 'max:255'],
            'body' => ['required', 'string', 'max:50000'],
            'audience' => ['required', Rule::in([
                Campaign::AUDIENCE_NEWSLETTER,
                Campaign::AUDIENCE_UPLOADED,
                ...Campaign::SUPPORTER_AUDIENCES,
            ])],
            // Required for the vendor segments that are meaningless without one:
            // "unpaid vendors" across every edition ever run is not a list
            // anyone means to send to.
            'event_id' => [
                Rule::requiredIf(fn () => in_array(
                    $request->input('audience'),
                    Campaign::EVENT_SCOPED_AUDIENCES,
                    true,
                )),
                'nullable',
                'integer',
                'exists:events,id',
            ],
            'scheduled_at' => ['nullable', 'date', 'after:now'],
        ]);

        // A campaign created with a send time starts life scheduled; the sweep
        // will dispatch it. Without one it stays a draft until an admin sends.
        $scheduledAt = $data['scheduled_at'] ?? null;

        $campaign = Campaign::create([
            ...$data,
            'scheduled_at' => $scheduledAt,
            'status' => $scheduledAt ? Campaign::STATUS_SCHEDULED : Campaign::STATUS_DRAFT,
            'created_by' => $request->user()->id,
        ]);

        // For the newsletter audience, snapshot the current active subscribers
        // into the recipient list immediately.
        if ($campaign->audience === Campaign::AUDIENCE_NEWSLETTER) {
            $this->seedNewsletterRecipients($campaign);
        }

        // Supporter audiences are snapshotted the same way, so the admin sees a
        // recipient count straight away and can schedule without a second step.
        if (in_array($campaign->audience, Campaign::SUPPORTER_AUDIENCES, true)) {
            $this->seedSupporterRecipients($campaign, $audiences);
        }

        return response()->json(['data' => $campaign->fresh()], 201);
    }

    public function update(Request $request, Campaign $campaign): JsonResponse
    {
        abort_unless($campaign->isEditable(), 422, 'Only draft or scheduled campaigns can be edited.');

        $data = $request->validate([
            'subject' => ['sometimes', 'string', 'max:255'],
            'body' => ['sometimes', 'string', 'max:50000'],
        ]);

        $campaign->update($data);

        return response()->json(['data' => $campaign->fresh()]);
    }

    /**
     * Set or clear a campaign's send time. Passing a null scheduled_at returns
     * the campaign to draft so it can be sent manually instead.
     */
    public function schedule(Request $request, Campaign $campaign): JsonResponse
    {
        abort_unless($campaign->isEditable(), 422, 'Only draft or scheduled campaigns can be scheduled.');

        $data = $request->validate([
            'scheduled_at' => ['present', 'nullable', 'date', 'after:now'],
        ]);

        $scheduledAt = $data['scheduled_at'] ?? null;

        // Require recipients up front rather than letting the sweep discover an
        // empty list at send time, when no admin is watching.
        if ($scheduledAt !== null) {
            abort_if($campaign->recipient_count < 1, 422, 'Add recipients before scheduling this campaign.');
        }

        $campaign->update([
            'scheduled_at' => $scheduledAt,
            'status' => $scheduledAt ? Campaign::STATUS_SCHEDULED : Campaign::STATUS_DRAFT,
        ]);

        return response()->json(['data' => $campaign->fresh()]);
    }

    /**
     * Upload a recipient list (.csv/.xlsx/.xls) for an "uploaded" campaign.
     */
    public function uploadRecipients(Request $request, Campaign $campaign, RecipientListParser $parser): JsonResponse
    {
        abort_unless($campaign->audience === Campaign::AUDIENCE_UPLOADED, 422, 'This campaign does not use an uploaded list.');
        abort_unless($campaign->isEditable(), 422, 'Recipients can only be changed before a campaign is sent.');

        $request->validate([
            'file' => ['required', 'file', 'mimes:csv,txt,xlsx,xls', 'max:5120'],
        ]);

        $result = $parser->parse($request->file('file'));

        // Replace any previously uploaded list.
        DB::transaction(function () use ($campaign, $result) {
            $campaign->recipients()->delete();

            $now = now();
            $rows = array_map(fn ($r) => [
                'campaign_id' => $campaign->id,
                'email' => $r['email'],
                'name' => $r['name'],
                'status' => CampaignRecipient::STATUS_PENDING,
                'created_at' => $now,
                'updated_at' => $now,
            ], $result['recipients']);

            foreach (array_chunk($rows, 500) as $chunk) {
                CampaignRecipient::insert($chunk);
            }

            $campaign->update(['recipient_count' => count($result['recipients'])]);
        });

        return response()->json([
            'data' => $campaign->fresh(),
            'imported' => count($result['recipients']),
            'skipped' => $result['skipped'],
        ]);
    }

    /**
     * Render the given subject/body inside the branded Koje email shell and
     * return the full HTML. Used by the composer's live preview — nothing is
     * persisted or sent.
     */
    public function preview(Request $request): Response
    {
        $data = $request->validate([
            'subject' => ['required', 'string', 'max:255'],
            'body' => ['required', 'string', 'max:50000'],
        ]);

        $campaign = new Campaign([
            'subject' => $data['subject'],
            'body' => $data['body'],
        ]);
        $recipient = new CampaignRecipient(['email' => 'preview@example.com', 'name' => 'there']);

        $html = (new CampaignEmail($campaign, $recipient, unsubscribeUrl: '#'))->render();

        return response($html, 200)->header('Content-Type', 'text/html');
    }

    public function send(Campaign $campaign): JsonResponse
    {
        abort_unless($campaign->isSendable(), 422, 'Campaign is not sendable (need a draft with at least one recipient).');

        // Clear any pending schedule: sending now means the sweep must not pick
        // this campaign up again when its original time arrives.
        $campaign->update(['status' => Campaign::STATUS_QUEUED, 'scheduled_at' => null]);
        SendCampaign::dispatch($campaign);

        return response()->json(['data' => $campaign->fresh(), 'message' => 'Campaign queued for sending.']);
    }

    /**
     * Attach a trigger rule to a campaign, making it fire from app state
     * (event registrants, newsletter cohorts) instead of a fixed schedule.
     */
    public function storeTrigger(Request $request, Campaign $campaign): JsonResponse
    {
        $data = $request->validate([
            'type' => ['required', Rule::in(CampaignTrigger::TYPES)],
            'event_id' => ['nullable', 'integer', 'exists:events,id'],
            'offset_days' => ['nullable', 'integer', 'min:0', 'max:365'],
            'offset_direction' => ['nullable', 'in:before,after'],
            'time_of_day' => ['nullable', 'date_format:H:i,H:i:s'],
            'enabled' => ['nullable', 'boolean'],
        ]);

        $trigger = $campaign->triggers()->create([
            'type' => $data['type'],
            'event_id' => $data['event_id'] ?? null,
            'offset_days' => $data['offset_days'] ?? 0,
            'offset_direction' => $data['offset_direction'] ?? 'before',
            'time_of_day' => $data['time_of_day'] ?? '09:00:00',
            'enabled' => $data['enabled'] ?? true,
        ]);

        return response()->json(['data' => $trigger->fresh()], 201);
    }

    public function destroyTrigger(Campaign $campaign, CampaignTrigger $trigger): JsonResponse
    {
        abort_unless($trigger->campaign_id === $campaign->id, 404);

        $trigger->delete();

        return response()->json(null, 204);
    }

    public function destroy(Campaign $campaign): JsonResponse
    {
        $campaign->delete();

        return response()->json(null, 204);
    }

    /**
     * Snapshot current active newsletter subscribers into the campaign's list.
     */
    private function seedNewsletterRecipients(Campaign $campaign): void
    {
        $now = now();
        NewsletterSubscriber::whereNull('unsubscribed_at')
            ->select('id', 'email', 'name')
            ->chunkById(500, function ($subscribers) use ($campaign, $now) {
                $rows = $subscribers->map(fn ($s) => [
                    'campaign_id' => $campaign->id,
                    'email' => $s->email,
                    'name' => $s->name,
                    'status' => CampaignRecipient::STATUS_PENDING,
                    'created_at' => $now,
                    'updated_at' => $now,
                ])->all();

                CampaignRecipient::insert($rows);
            });

        $campaign->update(['recipient_count' => $campaign->recipients()->count()]);
    }

    /**
     * Snapshot a supporter audience — every past volunteer, or every past donor
     * — into the campaign's list.
     *
     * Written through the same recipient table as the other audiences, so
     * sending, preview and the recipient screens need no special case.
     */
    private function seedSupporterRecipients(Campaign $campaign, SupporterAudienceResolver $audiences): void
    {
        $now = now();

        $rows = $audiences->resolve($campaign->audience, $campaign->event_id)
            ->map(fn (array $person) => [
                'campaign_id' => $campaign->id,
                'email' => $person['email'],
                'name' => $person['name'],
                'status' => CampaignRecipient::STATUS_PENDING,
                'created_at' => $now,
                'updated_at' => $now,
            ]);

        foreach ($rows->chunk(500) as $chunk) {
            CampaignRecipient::insert($chunk->all());
        }

        $campaign->update(['recipient_count' => $campaign->recipients()->count()]);
    }
}
