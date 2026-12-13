<?php

namespace Tests\Feature;

use App\Jobs\SendCampaign;
use App\Models\Campaign;
use App\Models\CampaignTrigger;
use App\Models\CampaignTriggerFire;
use App\Models\Event;
use App\Models\NewsletterSubscriber;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

/**
 * Triggered campaigns: a rule fires a campaign for an audience derived from app
 * state, once per occurrence.
 */
class CampaignTriggerTest extends TestCase
{
    use RefreshDatabase;

    private function adminToken(): string
    {
        return User::factory()->create(['role' => User::ROLE_ADMIN])->createToken('t')->plainTextToken;
    }

    private function campaign(): Campaign
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        return Campaign::create([
            'subject' => 'Triggered',
            'body' => 'Body',
            'audience' => Campaign::AUDIENCE_UPLOADED,
            'status' => Campaign::STATUS_DRAFT,
            'created_by' => $admin->id,
        ]);
    }

    private function eventWithRegistrants(int $count = 2, array $overrides = []): Event
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $event = Event::create(array_merge([
            'title' => 'Trigger Event',
            'starts_at' => now()->addDays(3),
            'is_published' => true,
            'created_by' => $admin->id,
        ], $overrides));

        for ($i = 1; $i <= $count; $i++) {
            $event->registrations()->create([
                'name' => "Reg {$i}",
                'email' => "reg{$i}@example.com",
            ]);
        }

        return $event->fresh();
    }

    // ---- Event registration triggers --------------------------------------

    public function test_due_event_trigger_fires_to_registrants(): void
    {
        Bus::fake();
        $campaign = $this->campaign();
        $event = $this->eventWithRegistrants(2);

        // 1 day before the event, at 09:00 — already past for an event 3 days out.
        $campaign->triggers()->create([
            'type' => CampaignTrigger::TYPE_EVENT_REGISTRATION,
            'event_id' => $event->id,
            'offset_days' => 10, // fires 10 days before start => already due
            'offset_direction' => 'before',
            'time_of_day' => '09:00:00',
        ]);

        $this->artisan('campaigns:fire-triggers')->assertSuccessful();

        $run = $campaign->runs()->latest('id')->first();
        $this->assertNotNull($run, 'a run is created for the occurrence');
        $this->assertSame(2, $run->recipient_count);
        Bus::assertDispatched(SendCampaign::class);
    }

    public function test_trigger_not_yet_due_does_not_fire(): void
    {
        Bus::fake();
        $campaign = $this->campaign();
        $event = $this->eventWithRegistrants(2, ['starts_at' => now()->addDays(30)]);

        // 1 day before a 30-day-out event is still far in the future.
        $campaign->triggers()->create([
            'type' => CampaignTrigger::TYPE_EVENT_REGISTRATION,
            'event_id' => $event->id,
            'offset_days' => 1,
            'offset_direction' => 'before',
            'time_of_day' => '09:00:00',
        ]);

        $this->artisan('campaigns:fire-triggers')->assertSuccessful();

        $this->assertSame(0, $campaign->runs()->count());
        Bus::assertNotDispatched(SendCampaign::class);
    }

    public function test_trigger_fires_only_once_per_occurrence(): void
    {
        Bus::fake();
        $campaign = $this->campaign();
        $event = $this->eventWithRegistrants(2);

        $campaign->triggers()->create([
            'type' => CampaignTrigger::TYPE_EVENT_REGISTRATION,
            'event_id' => $event->id,
            'offset_days' => 10,
            'offset_direction' => 'before',
            'time_of_day' => '09:00:00',
        ]);

        $this->artisan('campaigns:fire-triggers')->assertSuccessful();
        $this->artisan('campaigns:fire-triggers')->assertSuccessful();

        $this->assertSame(1, $campaign->runs()->count(), 'the claim prevents a second fire');
        $this->assertSame(1, CampaignTriggerFire::count());
        Bus::assertDispatchedTimes(SendCampaign::class, 1);
    }

    public function test_disabled_trigger_does_not_fire(): void
    {
        Bus::fake();
        $campaign = $this->campaign();
        $event = $this->eventWithRegistrants(2);

        $campaign->triggers()->create([
            'type' => CampaignTrigger::TYPE_EVENT_REGISTRATION,
            'event_id' => $event->id,
            'offset_days' => 10,
            'offset_direction' => 'before',
            'enabled' => false,
        ]);

        $this->artisan('campaigns:fire-triggers')->assertSuccessful();

        Bus::assertNotDispatched(SendCampaign::class);
    }

    public function test_paused_campaign_does_not_fire_its_triggers(): void
    {
        Bus::fake();
        $campaign = $this->campaign();
        $campaign->update(['is_paused' => true]);
        $event = $this->eventWithRegistrants(2);

        $campaign->triggers()->create([
            'type' => CampaignTrigger::TYPE_EVENT_REGISTRATION,
            'event_id' => $event->id,
            'offset_days' => 10,
            'offset_direction' => 'before',
        ]);

        $this->artisan('campaigns:fire-triggers')->assertSuccessful();

        Bus::assertNotDispatched(SendCampaign::class);
    }

    public function test_unpublished_event_is_ignored(): void
    {
        Bus::fake();
        $campaign = $this->campaign();
        $event = $this->eventWithRegistrants(2, ['is_published' => false]);

        $campaign->triggers()->create([
            'type' => CampaignTrigger::TYPE_EVENT_REGISTRATION,
            'event_id' => $event->id,
            'offset_days' => 10,
            'offset_direction' => 'before',
        ]);

        $this->artisan('campaigns:fire-triggers')->assertSuccessful();

        Bus::assertNotDispatched(SendCampaign::class);
    }

    public function test_event_with_no_registrants_does_not_fire(): void
    {
        Bus::fake();
        $campaign = $this->campaign();
        $event = $this->eventWithRegistrants(0);

        $campaign->triggers()->create([
            'type' => CampaignTrigger::TYPE_EVENT_REGISTRATION,
            'event_id' => $event->id,
            'offset_days' => 10,
            'offset_direction' => 'before',
        ]);

        $this->artisan('campaigns:fire-triggers')->assertSuccessful();

        Bus::assertNotDispatched(SendCampaign::class);
    }

    public function test_unscoped_trigger_fires_per_event(): void
    {
        Bus::fake();
        $campaign = $this->campaign();
        $this->eventWithRegistrants(1, ['title' => 'One']);
        $this->eventWithRegistrants(1, ['title' => 'Two']);

        // No event_id => every published event fires independently.
        $campaign->triggers()->create([
            'type' => CampaignTrigger::TYPE_EVENT_REGISTRATION,
            'offset_days' => 10,
            'offset_direction' => 'before',
        ]);

        $this->artisan('campaigns:fire-triggers')->assertSuccessful();

        $this->assertSame(2, $campaign->runs()->count(), 'one run per matching event');
        Bus::assertDispatchedTimes(SendCampaign::class, 2);
    }

    // ---- Newsletter signup triggers ---------------------------------------

    public function test_newsletter_cohort_trigger_fires_for_the_matching_day(): void
    {
        Bus::fake();
        $campaign = $this->campaign();

        // Joined 3 days ago — matches an offset_days=3 drip.
        $sub = NewsletterSubscriber::create(['email' => 'drip@example.com']);
        $sub->forceFill(['created_at' => now()->subDays(3)])->save();

        // Someone who joined today must NOT be in this cohort.
        NewsletterSubscriber::create(['email' => 'today@example.com']);

        $campaign->triggers()->create([
            'type' => CampaignTrigger::TYPE_NEWSLETTER_SIGNUP,
            'offset_days' => 3,
            'offset_direction' => 'after',
            'time_of_day' => '00:00:00',
        ]);

        $this->artisan('campaigns:fire-triggers')->assertSuccessful();

        $run = $campaign->runs()->latest('id')->first();
        $this->assertNotNull($run);
        $this->assertSame(1, $run->recipient_count);
        $this->assertTrue($run->recipients()->where('email', 'drip@example.com')->exists());
        $this->assertFalse($run->recipients()->where('email', 'today@example.com')->exists());
    }

    public function test_unsubscribed_are_excluded_from_the_cohort(): void
    {
        Bus::fake();
        $campaign = $this->campaign();

        $gone = NewsletterSubscriber::create([
            'email' => 'gone@example.com', 'unsubscribed_at' => now(),
        ]);
        $gone->forceFill(['created_at' => now()->subDays(3)])->save();

        $campaign->triggers()->create([
            'type' => CampaignTrigger::TYPE_NEWSLETTER_SIGNUP,
            'offset_days' => 3,
            'time_of_day' => '00:00:00',
        ]);

        $this->artisan('campaigns:fire-triggers')->assertSuccessful();

        Bus::assertNotDispatched(SendCampaign::class);
    }

    // ---- API --------------------------------------------------------------

    public function test_admin_can_attach_and_remove_a_trigger(): void
    {
        $campaign = $this->campaign();
        $event = $this->eventWithRegistrants(1);
        $token = $this->adminToken();

        $id = $this->withToken($token)
            ->postJson("/api/admin/campaigns/{$campaign->id}/triggers", [
                'type' => 'event_registration',
                'event_id' => $event->id,
                'offset_days' => 2,
                'offset_direction' => 'before',
                'time_of_day' => '09:00',
            ])
            ->assertCreated()
            ->json('data.id');

        $this->assertSame(1, $campaign->triggers()->count());

        $this->withToken($token)
            ->deleteJson("/api/admin/campaigns/{$campaign->id}/triggers/{$id}")
            ->assertNoContent();

        $this->assertSame(0, $campaign->triggers()->count());
    }

    public function test_invalid_trigger_type_is_rejected(): void
    {
        $campaign = $this->campaign();

        $this->withToken($this->adminToken())
            ->postJson("/api/admin/campaigns/{$campaign->id}/triggers", ['type' => 'full_moon'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('type');
    }

    public function test_non_admin_cannot_attach_a_trigger(): void
    {
        $campaign = $this->campaign();
        $token = User::factory()->create(['role' => User::ROLE_USER])->createToken('t')->plainTextToken;

        $this->withToken($token)
            ->postJson("/api/admin/campaigns/{$campaign->id}/triggers", [
                'type' => 'newsletter_signup',
            ])
            ->assertForbidden();
    }

    public function test_triggered_campaign_stays_live_after_a_send(): void
    {
        Mail::fake();
        $campaign = $this->campaign();
        $event = $this->eventWithRegistrants(1);

        $campaign->triggers()->create([
            'type' => CampaignTrigger::TYPE_EVENT_REGISTRATION,
            'event_id' => $event->id,
            'offset_days' => 10,
            'offset_direction' => 'before',
        ]);

        $this->artisan('campaigns:fire-triggers')->assertSuccessful();

        // A trigger-driven campaign must not park on "sent": it stays an editable
        // template that fires again for the next matching occurrence.
        $campaign->refresh();
        $this->assertNotSame(Campaign::STATUS_SENT, $campaign->status);
        $this->assertTrue($campaign->isEditable());
    }
}
