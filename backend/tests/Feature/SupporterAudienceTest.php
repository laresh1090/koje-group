<?php

namespace Tests\Feature;

use App\Jobs\SendCampaign;
use App\Models\Campaign;
use App\Models\CampaignRun;
use App\Models\Event;
use App\Models\EventDonation;
use App\Models\FormSubmission;
use App\Models\NewsletterSubscriber;
use App\Models\User;
use Database\Seeders\FormDefinitionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * Retargeting audiences: everyone who has ever volunteered, and everyone who
 * has ever donated.
 *
 * Giving and volunteering are always tied to an event, so these lists are how a
 * new event reaches people who helped with a previous one. Distinct from the
 * volunteer_signup / donation triggers in CampaignTriggerTest, which mail a
 * single day's cohort as a drip rather than the standing list.
 */
class SupporterAudienceTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(FormDefinitionSeeder::class);
    }

    private function adminToken(): string
    {
        return User::factory()->create(['role' => User::ROLE_ADMIN])
            ->createToken('t')->plainTextToken;
    }

    private function publishedEvent(array $attributes = []): Event
    {
        return Event::create([
            'title' => 'Founder Summit',
            'starts_at' => now()->addDays(10),
            'is_published' => true,
            // Volunteering is opt-in per event; without this the submit is 422.
            'volunteers_enabled' => true,
            'created_by' => User::factory()->create(['role' => User::ROLE_ADMIN])->id,
            ...$attributes,
        ]);
    }

    /**
     * Volunteer for an event, the only way volunteering happens.
     */
    private function volunteerFor(Event $event, string $email, string $name = 'Ada'): FormSubmission
    {
        $this->postJson("/api/events/{$event->slug}/forms/volunteer/submit", [
            'name' => $name,
            'email' => $email,
        ])->assertCreated();

        return FormSubmission::where('email', $email)->latest('id')->firstOrFail();
    }

    private function donateTo(Event $event, string $email, array $extra = []): EventDonation
    {
        return EventDonation::create([
            'event_id' => $event->id,
            'name' => 'Ada',
            'email' => $email,
            'status' => EventDonation::STATUS_CONFIRMED,
            ...$extra,
        ]);
    }

    private function createCampaign(string $audience): Campaign
    {
        $res = $this->withToken($this->adminToken())->postJson('/api/admin/campaigns', [
            'subject' => 'A new event',
            'body' => '<p>Come back and help.</p>',
            'audience' => $audience,
        ])->assertCreated();

        return Campaign::findOrFail($res->json('data.id'));
    }

    /* ----------------------------------------------------------------
     | Past volunteers
     * ---------------------------------------------------------------- */

    public function test_past_volunteers_audience_spans_every_event(): void
    {
        // The whole point: someone who helped with an earlier event is exactly
        // who we want to reach about the next one.
        $first = $this->publishedEvent(['title' => 'First Edition']);
        $second = $this->publishedEvent(['title' => 'Second Edition']);

        $this->volunteerFor($first, 'ada@example.com');
        $this->volunteerFor($second, 'bee@example.com');

        $campaign = $this->createCampaign(Campaign::AUDIENCE_PAST_VOLUNTEERS);

        $this->assertSame(2, $campaign->recipient_count);
        $this->assertDatabaseHas('campaign_recipients', [
            'campaign_id' => $campaign->id,
            'email' => 'ada@example.com',
        ]);
        $this->assertDatabaseHas('campaign_recipients', [
            'campaign_id' => $campaign->id,
            'email' => 'bee@example.com',
        ]);
    }

    public function test_someone_who_volunteered_repeatedly_is_listed_once(): void
    {
        $first = $this->publishedEvent(['title' => 'First Edition']);
        $second = $this->publishedEvent(['title' => 'Second Edition']);

        $this->volunteerFor($first, 'ada@example.com');
        $this->volunteerFor($second, 'ada@example.com');

        $campaign = $this->createCampaign(Campaign::AUDIENCE_PAST_VOLUNTEERS);

        // One person, not one row per event they helped with.
        $this->assertSame(1, $campaign->recipient_count);
    }

    public function test_declined_volunteers_are_not_retargeted(): void
    {
        $event = $this->publishedEvent();

        $this->volunteerFor($event, 'ada@example.com');
        $declined = $this->volunteerFor($event, 'bee@example.com');
        $declined->update(['status' => FormSubmission::STATUS_DECLINED]);

        $campaign = $this->createCampaign(Campaign::AUDIENCE_PAST_VOLUNTEERS);

        $this->assertSame(1, $campaign->recipient_count);
        $this->assertDatabaseMissing('campaign_recipients', [
            'campaign_id' => $campaign->id,
            'email' => 'bee@example.com',
        ]);
    }

    public function test_donors_are_not_swept_into_the_volunteer_audience(): void
    {
        $event = $this->publishedEvent();

        $this->volunteerFor($event, 'ada@example.com');
        $this->donateTo($event, 'donor@example.com');

        $campaign = $this->createCampaign(Campaign::AUDIENCE_PAST_VOLUNTEERS);

        $this->assertSame(1, $campaign->recipient_count);
        $this->assertDatabaseMissing('campaign_recipients', [
            'campaign_id' => $campaign->id,
            'email' => 'donor@example.com',
        ]);
    }

    /* ----------------------------------------------------------------
     | Past donors
     * ---------------------------------------------------------------- */

    public function test_past_donors_audience_spans_every_event_and_includes_pledges(): void
    {
        $first = $this->publishedEvent(['title' => 'First Edition']);
        $second = $this->publishedEvent(['title' => 'Second Edition']);

        $this->donateTo($first, 'ada@example.com');
        // A pledge is still a supporter worth telling about the next event.
        $this->donateTo($second, 'bee@example.com', [
            'status' => EventDonation::STATUS_PLEDGED,
        ]);

        $campaign = $this->createCampaign(Campaign::AUDIENCE_PAST_DONORS);

        $this->assertSame(2, $campaign->recipient_count);
    }

    public function test_voided_donations_are_not_retargeted(): void
    {
        $event = $this->publishedEvent();

        $this->donateTo($event, 'ada@example.com');
        // A void is how an admin marks a gift that never actually happened.
        $this->donateTo($event, 'void@example.com', [
            'status' => EventDonation::STATUS_VOID,
        ]);

        $campaign = $this->createCampaign(Campaign::AUDIENCE_PAST_DONORS);

        $this->assertSame(1, $campaign->recipient_count);
        $this->assertDatabaseMissing('campaign_recipients', [
            'campaign_id' => $campaign->id,
            'email' => 'void@example.com',
        ]);
    }

    /* ----------------------------------------------------------------
     | Shared behaviour
     * ---------------------------------------------------------------- */

    public function test_unsubscribed_supporters_are_left_out_of_the_list(): void
    {
        $event = $this->publishedEvent();

        $this->volunteerFor($event, 'ada@example.com');
        $this->volunteerFor($event, 'gone@example.com');

        NewsletterSubscriber::create([
            'email' => 'gone@example.com',
            'unsubscribed_at' => now(),
        ]);

        $campaign = $this->createCampaign(Campaign::AUDIENCE_PAST_VOLUNTEERS);

        // Suppressed at list-building time, so the count the admin reviews is
        // honest rather than being quietly trimmed at send time.
        $this->assertSame(1, $campaign->recipient_count);
        $this->assertDatabaseMissing('campaign_recipients', [
            'campaign_id' => $campaign->id,
            'email' => 'gone@example.com',
        ]);
    }

    public function test_a_supporter_campaign_cannot_take_an_uploaded_list(): void
    {
        $campaign = $this->createCampaign(Campaign::AUDIENCE_PAST_VOLUNTEERS);

        $this->withToken($this->adminToken())
            ->post("/api/admin/campaigns/{$campaign->id}/recipients", [])
            ->assertStatus(422);
    }

    public function test_a_recurring_supporter_campaign_picks_up_new_volunteers_each_cycle(): void
    {
        $event = $this->publishedEvent();
        $this->volunteerFor($event, 'ada@example.com');

        $campaign = $this->createCampaign(Campaign::AUDIENCE_PAST_VOLUNTEERS);
        $campaign->update(['recurrence' => 'weekly']);

        // Someone volunteers after the campaign was created. A recurring send
        // must reach them on the next cycle — that is the point of the list.
        $this->volunteerFor($event, 'bee@example.com');

        $run = $campaign->runs()->create([
            'status' => CampaignRun::STATUS_QUEUED,
            'started_at' => now(),
        ]);
        SendCampaign::seedRunRecipients($campaign->fresh(), $run);

        $emails = $run->recipients()->pluck('email')->all();

        $this->assertContains('ada@example.com', $emails);
        $this->assertContains('bee@example.com', $emails);
    }

    public function test_a_one_shot_supporter_campaign_sends_to_the_reviewed_list(): void
    {
        $event = $this->publishedEvent();
        $this->volunteerFor($event, 'ada@example.com');

        $campaign = $this->createCampaign(Campaign::AUDIENCE_PAST_VOLUNTEERS);

        // Not recurring, so the admin sends to exactly the list they reviewed —
        // a late arrival must not silently join the send.
        $this->volunteerFor($event, 'late@example.com');

        $run = $campaign->runs()->create([
            'status' => CampaignRun::STATUS_QUEUED,
            'started_at' => now(),
        ]);
        SendCampaign::seedRunRecipients($campaign->fresh(), $run);

        $emails = $run->recipients()->pluck('email')->all();

        $this->assertContains('ada@example.com', $emails);
        $this->assertNotContains('late@example.com', $emails);
    }
}
