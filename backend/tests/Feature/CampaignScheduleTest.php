<?php

namespace Tests\Feature;

use App\Jobs\SendCampaign;
use App\Models\Campaign;
use App\Models\NewsletterSubscriber;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Bus;
use Tests\TestCase;

/**
 * Scheduled broadcast sends: a campaign carries a send time, and the
 * campaigns:dispatch-due sweep queues it once that time has passed.
 */
class CampaignScheduleTest extends TestCase
{
    use RefreshDatabase;

    private function adminToken(): string
    {
        return User::factory()->create(['role' => User::ROLE_ADMIN])->createToken('t')->plainTextToken;
    }

    /** A campaign with recipients, ready to be scheduled. */
    private function campaignWithRecipients(array $overrides = []): Campaign
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $campaign = Campaign::create(array_merge([
            'subject' => 'Scheduled news',
            'body' => 'Body',
            'audience' => Campaign::AUDIENCE_NEWSLETTER,
            'status' => Campaign::STATUS_DRAFT,
            'created_by' => $admin->id,
        ], $overrides));

        $campaign->recipients()->create(['email' => 'a@example.com', 'status' => 'pending']);
        $campaign->update(['recipient_count' => 1]);

        return $campaign->fresh();
    }

    public function test_creating_with_a_send_time_starts_scheduled(): void
    {
        NewsletterSubscriber::create(['email' => 'a@example.com']);
        $at = now()->addDay();

        $res = $this->withToken($this->adminToken())->postJson('/api/admin/campaigns', [
            'subject' => 'Later', 'body' => 'Body', 'audience' => 'newsletter',
            'scheduled_at' => $at->toIso8601String(),
        ])->assertCreated();

        $campaign = Campaign::find($res->json('data.id'));
        $this->assertSame(Campaign::STATUS_SCHEDULED, $campaign->status);
        $this->assertNotNull($campaign->scheduled_at);
    }

    public function test_creating_without_a_send_time_stays_draft(): void
    {
        NewsletterSubscriber::create(['email' => 'a@example.com']);

        $res = $this->withToken($this->adminToken())->postJson('/api/admin/campaigns', [
            'subject' => 'Now', 'body' => 'Body', 'audience' => 'newsletter',
        ])->assertCreated();

        $campaign = Campaign::find($res->json('data.id'));
        $this->assertSame(Campaign::STATUS_DRAFT, $campaign->status);
        $this->assertNull($campaign->scheduled_at);
    }

    public function test_a_send_time_in_the_past_is_rejected(): void
    {
        $campaign = $this->campaignWithRecipients();

        $this->withToken($this->adminToken())
            ->putJson("/api/admin/campaigns/{$campaign->id}/schedule", [
                'scheduled_at' => now()->subHour()->toIso8601String(),
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('scheduled_at');
    }

    public function test_scheduling_requires_recipients(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $empty = Campaign::create([
            'subject' => 'Empty', 'body' => 'B', 'audience' => Campaign::AUDIENCE_UPLOADED,
            'status' => Campaign::STATUS_DRAFT, 'created_by' => $admin->id,
        ]);

        $this->withToken($this->adminToken())
            ->putJson("/api/admin/campaigns/{$empty->id}/schedule", [
                'scheduled_at' => now()->addDay()->toIso8601String(),
            ])
            ->assertStatus(422);
    }

    public function test_clearing_the_send_time_returns_campaign_to_draft(): void
    {
        $campaign = $this->campaignWithRecipients([
            'status' => Campaign::STATUS_SCHEDULED,
            'scheduled_at' => now()->addDay(),
        ]);

        $this->withToken($this->adminToken())
            ->putJson("/api/admin/campaigns/{$campaign->id}/schedule", ['scheduled_at' => null])
            ->assertOk();

        $campaign->refresh();
        $this->assertSame(Campaign::STATUS_DRAFT, $campaign->status);
        $this->assertNull($campaign->scheduled_at);
    }

    public function test_due_campaign_is_dispatched_by_the_sweep(): void
    {
        Bus::fake();
        $campaign = $this->campaignWithRecipients([
            'status' => Campaign::STATUS_SCHEDULED,
            'scheduled_at' => now()->subMinute(),
        ]);

        $this->artisan('campaigns:dispatch-due')->assertSuccessful();

        $campaign->refresh();
        $this->assertSame(Campaign::STATUS_QUEUED, $campaign->status);
        $this->assertNull($campaign->scheduled_at, 'the schedule is cleared once claimed');
        Bus::assertDispatched(SendCampaign::class);
    }

    public function test_future_campaign_is_left_alone(): void
    {
        Bus::fake();
        $campaign = $this->campaignWithRecipients([
            'status' => Campaign::STATUS_SCHEDULED,
            'scheduled_at' => now()->addHours(2),
        ]);

        $this->artisan('campaigns:dispatch-due')->assertSuccessful();

        $this->assertSame(Campaign::STATUS_SCHEDULED, $campaign->fresh()->status);
        Bus::assertNotDispatched(SendCampaign::class);
    }

    public function test_sweep_is_idempotent_across_runs(): void
    {
        Bus::fake();
        $this->campaignWithRecipients([
            'status' => Campaign::STATUS_SCHEDULED,
            'scheduled_at' => now()->subMinute(),
        ]);

        $this->artisan('campaigns:dispatch-due')->assertSuccessful();
        $this->artisan('campaigns:dispatch-due')->assertSuccessful();

        // The claim flips status away from 'scheduled', so the second sweep
        // finds nothing — the campaign is queued exactly once.
        Bus::assertDispatchedTimes(SendCampaign::class, 1);
    }

    public function test_due_campaign_without_recipients_is_marked_failed(): void
    {
        Bus::fake();
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $campaign = Campaign::create([
            'subject' => 'Empty', 'body' => 'B', 'audience' => Campaign::AUDIENCE_UPLOADED,
            'status' => Campaign::STATUS_SCHEDULED, 'scheduled_at' => now()->subMinute(),
            'created_by' => $admin->id,
        ]);

        $this->artisan('campaigns:dispatch-due')->assertSuccessful();

        $this->assertSame(Campaign::STATUS_FAILED, $campaign->fresh()->status);
        Bus::assertNotDispatched(SendCampaign::class);
    }

    public function test_sending_manually_clears_a_pending_schedule(): void
    {
        Bus::fake();
        $campaign = $this->campaignWithRecipients([
            'status' => Campaign::STATUS_SCHEDULED,
            'scheduled_at' => now()->addDay(),
        ]);

        $this->withToken($this->adminToken())
            ->postJson("/api/admin/campaigns/{$campaign->id}/send")
            ->assertOk();

        $campaign->refresh();
        $this->assertSame(Campaign::STATUS_QUEUED, $campaign->status);
        $this->assertNull($campaign->scheduled_at);

        // The later sweep must not send it a second time.
        $this->travelTo(now()->addDays(2));
        $this->artisan('campaigns:dispatch-due')->assertSuccessful();
        Bus::assertDispatchedTimes(SendCampaign::class, 1);
    }

    public function test_a_sent_campaign_cannot_be_scheduled(): void
    {
        $campaign = $this->campaignWithRecipients(['status' => Campaign::STATUS_SENT]);

        $this->withToken($this->adminToken())
            ->putJson("/api/admin/campaigns/{$campaign->id}/schedule", [
                'scheduled_at' => now()->addDay()->toIso8601String(),
            ])
            ->assertStatus(422);
    }

    public function test_non_admin_cannot_schedule(): void
    {
        $campaign = $this->campaignWithRecipients();
        $token = User::factory()->create(['role' => User::ROLE_USER])->createToken('t')->plainTextToken;

        $this->withToken($token)
            ->putJson("/api/admin/campaigns/{$campaign->id}/schedule", [
                'scheduled_at' => now()->addDay()->toIso8601String(),
            ])
            ->assertForbidden();
    }
}
