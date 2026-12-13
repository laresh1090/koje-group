<?php

namespace Tests\Feature;

use App\Jobs\SendCampaign;
use App\Mail\CampaignEmail;
use App\Models\Campaign;
use App\Models\CampaignRun;
use App\Models\NewsletterSubscriber;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

/**
 * Recurring campaigns: a campaign is a template that sends on a cadence, with
 * one CampaignRun per cycle carrying that cycle's counts.
 */
class CampaignRecurrenceTest extends TestCase
{
    use RefreshDatabase;

    private function adminToken(): string
    {
        return User::factory()->create(['role' => User::ROLE_ADMIN])->createToken('t')->plainTextToken;
    }

    private function campaign(array $overrides = []): Campaign
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $campaign = Campaign::create(array_merge([
            'subject' => 'Digest',
            'body' => 'Body',
            'audience' => Campaign::AUDIENCE_NEWSLETTER,
            'status' => Campaign::STATUS_DRAFT,
            'created_by' => $admin->id,
        ], $overrides));

        $campaign->recipients()->create(['email' => 'a@example.com', 'status' => 'pending']);
        $campaign->update(['recipient_count' => 1]);

        return $campaign->fresh();
    }

    // ---- Occurrence maths -------------------------------------------------

    public function test_daily_next_occurrence_rolls_to_tomorrow_once_passed(): void
    {
        $c = $this->campaign(['recurrence' => 'daily', 'recurrence_time' => '09:00:00']);

        $before = $c->nextOccurrenceAfter(Carbon::parse('2026-08-01 07:00:00'));
        $this->assertSame('2026-08-01 09:00:00', $before->toDateTimeString());

        $after = $c->nextOccurrenceAfter(Carbon::parse('2026-08-01 10:00:00'));
        $this->assertSame('2026-08-02 09:00:00', $after->toDateTimeString());
    }

    public function test_weekly_lands_on_the_configured_weekday(): void
    {
        // 1 = Monday.
        $c = $this->campaign([
            'recurrence' => 'weekly',
            'recurrence_time' => '08:30:00',
            'recurrence_weekday' => 1,
        ]);

        // 2026-08-01 is a Saturday.
        $next = $c->nextOccurrenceAfter(Carbon::parse('2026-08-01 12:00:00'));

        $this->assertSame(Carbon::MONDAY, $next->dayOfWeek);
        $this->assertSame('2026-08-03 08:30:00', $next->toDateTimeString());
    }

    public function test_monthly_is_capped_at_day_28(): void
    {
        // Day 31 would not exist in February; the cap keeps every month valid.
        $c = $this->campaign([
            'recurrence' => 'monthly',
            'recurrence_time' => '09:00:00',
            'recurrence_day_of_month' => 28,
        ]);

        $next = $c->nextOccurrenceAfter(Carbon::parse('2026-01-30 09:00:00'));

        $this->assertSame('2026-02-28 09:00:00', $next->toDateTimeString());
    }

    public function test_next_occurrence_is_strictly_after_the_given_moment(): void
    {
        $c = $this->campaign(['recurrence' => 'daily', 'recurrence_time' => '09:00:00']);

        // Exactly on the boundary must roll forward, else a just-sent occurrence
        // would be rescheduled for itself and send twice.
        $next = $c->nextOccurrenceAfter(Carbon::parse('2026-08-01 09:00:00'));

        $this->assertSame('2026-08-02 09:00:00', $next->toDateTimeString());
    }

    public function test_end_date_stops_the_series(): void
    {
        $c = $this->campaign([
            'recurrence' => 'daily',
            'recurrence_time' => '09:00:00',
            'recurrence_ends_at' => Carbon::parse('2026-08-01 12:00:00'),
        ]);

        $this->assertNull($c->nextOccurrenceAfter(Carbon::parse('2026-08-02 07:00:00')));
    }

    public function test_max_runs_stops_the_series(): void
    {
        $c = $this->campaign([
            'recurrence' => 'daily',
            'recurrence_time' => '09:00:00',
            'max_runs' => 2,
            'runs_count' => 2,
        ]);

        $this->assertNull($c->nextOccurrenceAfter(Carbon::parse('2026-08-01 07:00:00')));
    }

    public function test_non_recurring_campaign_has_no_next_occurrence(): void
    {
        $this->assertNull($this->campaign()->nextOccurrenceAfter(now()));
    }

    // ---- Sending ----------------------------------------------------------

    public function test_send_creates_a_run_and_reschedules_the_next_cycle(): void
    {
        Mail::fake();
        NewsletterSubscriber::create(['email' => 'a@example.com']);

        $campaign = $this->campaign([
            'recurrence' => 'daily',
            'recurrence_time' => '09:00:00',
            'status' => Campaign::STATUS_QUEUED,
        ]);

        (new SendCampaign($campaign))->handle();

        $campaign->refresh();
        $this->assertSame(1, $campaign->runs()->count());
        $this->assertSame(1, $campaign->runs_count);

        // Recurring: back to scheduled, holding the next occurrence.
        $this->assertSame(Campaign::STATUS_SCHEDULED, $campaign->status);
        $this->assertNotNull($campaign->scheduled_at);
        $this->assertTrue($campaign->scheduled_at->greaterThan(now()));

        $run = $campaign->runs()->first();
        $this->assertSame(CampaignRun::STATUS_SENT, $run->status);
        $this->assertSame(1, $run->sent_count);
    }

    public function test_each_cycle_gets_its_own_run_and_the_same_person_is_mailed_again(): void
    {
        Mail::fake();
        NewsletterSubscriber::create(['email' => 'a@example.com']);

        $campaign = $this->campaign([
            'recurrence' => 'daily',
            'recurrence_time' => '09:00:00',
            'status' => Campaign::STATUS_QUEUED,
        ]);

        (new SendCampaign($campaign))->handle();
        (new SendCampaign($campaign->fresh()))->handle();

        $campaign->refresh();
        $this->assertSame(2, $campaign->runs()->count(), 'one run per cycle');
        $this->assertSame(2, $campaign->runs_count);

        // The crux of the restructure: campaign_recipients is unique per
        // (campaign, email), so a recurring send would be impossible without a
        // per-run ledger.
        Mail::assertSent(CampaignEmail::class, 2);
    }

    public function test_series_settles_on_sent_when_exhausted(): void
    {
        Mail::fake();
        NewsletterSubscriber::create(['email' => 'a@example.com']);

        $campaign = $this->campaign([
            'recurrence' => 'daily',
            'recurrence_time' => '09:00:00',
            'max_runs' => 1,
            'status' => Campaign::STATUS_QUEUED,
        ]);

        (new SendCampaign($campaign))->handle();

        $campaign->refresh();
        $this->assertSame(Campaign::STATUS_SENT, $campaign->status);
        $this->assertNull($campaign->scheduled_at, 'no further occurrence is scheduled');
    }

    public function test_recurring_newsletter_resnapshots_new_subscribers_each_cycle(): void
    {
        Mail::fake();
        NewsletterSubscriber::create(['email' => 'first@example.com']);

        $campaign = $this->campaign([
            'recurrence' => 'daily',
            'recurrence_time' => '09:00:00',
            'status' => Campaign::STATUS_QUEUED,
        ]);

        (new SendCampaign($campaign))->handle();

        // Someone joins between cycles — a digest must reach them.
        NewsletterSubscriber::create(['email' => 'second@example.com']);

        (new SendCampaign($campaign->fresh()))->handle();

        $latest = $campaign->runs()->latest('id')->first();
        $this->assertSame(2, $latest->recipient_count);
        $this->assertTrue(
            $latest->recipients()->where('email', 'second@example.com')->exists(),
            'a subscriber who joined between cycles receives the next digest'
        );
    }

    public function test_paused_campaign_is_skipped_by_the_sweep(): void
    {
        Bus::fake();
        $campaign = $this->campaign([
            'recurrence' => 'daily',
            'recurrence_time' => '09:00:00',
            'status' => Campaign::STATUS_SCHEDULED,
            'scheduled_at' => now()->subMinute(),
            'is_paused' => true,
        ]);

        $this->artisan('campaigns:dispatch-due')->assertSuccessful();

        Bus::assertNotDispatched(SendCampaign::class);
        $this->assertSame(Campaign::STATUS_SCHEDULED, $campaign->fresh()->status);
    }

    // ---- API --------------------------------------------------------------

    public function test_admin_can_set_a_recurrence_rule(): void
    {
        $campaign = $this->campaign();

        $this->withToken($this->adminToken())
            ->putJson("/api/admin/campaigns/{$campaign->id}/recurrence", [
                'recurrence' => 'weekly',
                'recurrence_time' => '08:00',
                'recurrence_weekday' => 1,
            ])
            ->assertOk()
            ->assertJsonPath('data.recurrence', 'weekly');

        $campaign->refresh();
        $this->assertSame(Campaign::STATUS_SCHEDULED, $campaign->status);
        $this->assertNotNull($campaign->scheduled_at);
    }

    public function test_clearing_recurrence_returns_campaign_to_draft(): void
    {
        $campaign = $this->campaign([
            'recurrence' => 'daily',
            'recurrence_time' => '09:00:00',
            'status' => Campaign::STATUS_SCHEDULED,
            'scheduled_at' => now()->addDay(),
        ]);

        $this->withToken($this->adminToken())
            ->putJson("/api/admin/campaigns/{$campaign->id}/recurrence", ['recurrence' => 'none'])
            ->assertOk();

        $campaign->refresh();
        $this->assertSame(Campaign::STATUS_DRAFT, $campaign->status);
        $this->assertNull($campaign->scheduled_at);
    }

    public function test_recurrence_requires_recipients(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $empty = Campaign::create([
            'subject' => 'E', 'body' => 'B', 'audience' => Campaign::AUDIENCE_UPLOADED,
            'status' => Campaign::STATUS_DRAFT, 'created_by' => $admin->id,
        ]);

        $this->withToken($this->adminToken())
            ->putJson("/api/admin/campaigns/{$empty->id}/recurrence", ['recurrence' => 'daily'])
            ->assertStatus(422);
    }

    public function test_invalid_recurrence_is_rejected(): void
    {
        $campaign = $this->campaign();

        $this->withToken($this->adminToken())
            ->putJson("/api/admin/campaigns/{$campaign->id}/recurrence", ['recurrence' => 'fortnightly'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('recurrence');
    }

    public function test_resuming_rolls_a_stale_send_time_forward(): void
    {
        $campaign = $this->campaign([
            'recurrence' => 'daily',
            'recurrence_time' => '09:00:00',
            'status' => Campaign::STATUS_SCHEDULED,
            'scheduled_at' => now()->subDays(3), // missed while paused
            'is_paused' => true,
        ]);

        $this->withToken($this->adminToken())
            ->putJson("/api/admin/campaigns/{$campaign->id}/pause", ['is_paused' => false])
            ->assertOk();

        $campaign->refresh();
        $this->assertFalse($campaign->is_paused);
        $this->assertTrue(
            $campaign->scheduled_at->greaterThan(now()),
            'resuming must not fire the missed occurrences immediately'
        );
    }

    public function test_run_history_is_returned_on_show(): void
    {
        Mail::fake();
        NewsletterSubscriber::create(['email' => 'a@example.com']);
        $campaign = $this->campaign([
            'recurrence' => 'daily', 'recurrence_time' => '09:00:00',
            'status' => Campaign::STATUS_QUEUED,
        ]);

        (new SendCampaign($campaign))->handle();

        $this->withToken($this->adminToken())
            ->getJson("/api/admin/campaigns/{$campaign->id}")
            ->assertOk()
            ->assertJsonCount(1, 'runs')
            ->assertJsonPath('runs.0.status', CampaignRun::STATUS_SENT);
    }
}
