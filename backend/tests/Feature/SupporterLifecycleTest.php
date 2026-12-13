<?php

namespace Tests\Feature;

use App\Mail\PartnerEnquiryReceived;
use App\Models\Campaign;
use App\Models\CampaignRunRecipient;
use App\Models\CampaignTrigger;
use App\Models\Event;
use App\Models\EventDonation;
use App\Models\EventRegistration;
use App\Models\FormSubmission;
use App\Models\NewsletterSubscriber;
use App\Models\User;
use App\Services\SupporterAccountLinker;
use Database\Seeders\FormDefinitionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

/**
 * Supporter records across the whole feature, now that volunteer applications
 * and questionnaire responses are both form submissions.
 *
 * These cover behaviour the old VolunteerTest and QuestionnaireTest suites
 * asserted against the endpoints those forms used to have. The endpoints are
 * gone; the behaviour is not.
 */
class SupporterLifecycleTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(FormDefinitionSeeder::class);
    }

    protected function publishedEvent(array $attributes = []): Event
    {
        return Event::create([
            'title' => 'Founder Summit',
            'starts_at' => now()->addDays(10),
            'is_published' => true,
            'created_by' => User::factory()->create(['role' => User::ROLE_ADMIN])->id,
            ...$attributes,
        ]);
    }

    protected function volunteer(string $email, array $extra = []): FormSubmission
    {
        $this->postJson('/api/forms/volunteer/submit', [
            'name' => 'Ada',
            'email' => $email,
            ...$extra,
        ])->assertCreated();

        return FormSubmission::where('email', $email)->latest('id')->firstOrFail();
    }

    /* ----------------------------------------------------------------
     | Volunteering through an event
     * ---------------------------------------------------------------- */

    public function test_volunteering_from_an_event_page_is_pinned_to_that_event(): void
    {
        $event = $this->publishedEvent(['volunteers_enabled' => true]);
        $other = $this->publishedEvent(['title' => 'Another', 'volunteers_enabled' => true]);

        $this->postJson("/api/events/{$event->slug}/volunteer", [
            'name' => 'Ada',
            'email' => 'ada@example.com',
            // The URL wins: an answer cannot reassign the application.
            'event' => $other->id,
        ])->assertCreated();

        $this->assertSame($event->id, FormSubmission::firstOrFail()->event_id);
    }

    public function test_volunteering_is_rejected_when_the_event_has_it_switched_off(): void
    {
        $event = $this->publishedEvent(['volunteers_enabled' => false]);

        $this->postJson("/api/events/{$event->slug}/volunteer", [
            'name' => 'Ada',
            'email' => 'ada@example.com',
        ])->assertStatus(422);

        $this->assertSame(0, FormSubmission::count());
    }

    public function test_an_unpublished_event_has_no_volunteer_endpoint(): void
    {
        $event = $this->publishedEvent([
            'is_published' => false,
            'volunteers_enabled' => true,
        ]);

        $this->postJson("/api/events/{$event->slug}/volunteer", [
            'name' => 'Ada',
            'email' => 'ada@example.com',
        ])->assertNotFound();
    }

    /* ----------------------------------------------------------------
     | Account claiming — the payoff of keying everything by email
     * ---------------------------------------------------------------- */

    public function test_claiming_an_account_backfills_every_supporter_record(): void
    {
        $event = $this->publishedEvent();

        EventDonation::create([
            'event_id' => $event->id, 'name' => 'Ada', 'email' => 'ada@example.com',
            'status' => EventDonation::STATUS_PLEDGED,
        ]);
        EventRegistration::create([
            'event_id' => $event->id, 'name' => 'Ada', 'email' => 'ada@example.com',
        ]);
        $this->volunteer('ada@example.com');

        $user = User::factory()->create(['email' => 'ada@example.com']);

        $linked = app(SupporterAccountLinker::class)->link($user);

        $this->assertSame(1, $linked['donations']);
        $this->assertSame(1, $linked['registrations']);
        // Volunteer applications and questionnaire responses are both form
        // submissions now, so they are linked under one key.
        $this->assertSame(1, $linked['form_submissions']);

        $this->assertSame($user->id, EventDonation::first()->user_id);
        $this->assertSame($user->id, FormSubmission::first()->user_id);
    }

    public function test_linking_never_reassigns_rows_owned_by_someone_else(): void
    {
        $other = User::factory()->create(['email' => 'other@example.com']);

        $submission = $this->volunteer('ada@example.com');
        $submission->update(['user_id' => $other->id]);

        $user = User::factory()->create(['email' => 'ada@example.com']);
        app(SupporterAccountLinker::class)->link($user);

        $this->assertSame($other->id, $submission->fresh()->user_id);
    }

    /* ----------------------------------------------------------------
     | Retargeting volunteers with a campaign
     * ---------------------------------------------------------------- */

    public function test_volunteer_trigger_fires_for_the_right_cohort(): void
    {
        // The trigger's time_of_day defaults to 09:00, so an unfrozen clock
        // makes this pass in the afternoon and fail in the morning.
        $this->freezeMidday();

        $this->volunteer('ada@example.com');

        $declined = $this->volunteer('bee@example.com');
        $declined->update(['status' => FormSubmission::STATUS_DECLINED]);

        // A questionnaire response is not a volunteer, so it must not be swept in.
        $this->postJson('/api/forms/questionnaire/submit', [
            'full_name' => 'Cee',
            'email' => 'cee@example.com',
            'country' => 'NG',
        ])->assertCreated();

        $campaign = Campaign::create([
            'subject' => 'Thanks for offering to help',
            'body' => '<p>Hello</p>',
            'audience' => Campaign::AUDIENCE_UPLOADED,
            'status' => Campaign::STATUS_DRAFT,
            'created_by' => User::factory()->create(['role' => User::ROLE_ADMIN])->id,
        ]);

        CampaignTrigger::create([
            'campaign_id' => $campaign->id,
            'type' => CampaignTrigger::TYPE_VOLUNTEER_SIGNUP,
            'offset_days' => 0,
            'enabled' => true,
        ]);

        Artisan::call('campaigns:fire-triggers');

        // Trigger-fired recipients belong to the run, not to the campaign's
        // own audience list.
        $emails = CampaignRunRecipient::whereIn(
            'campaign_run_id',
            $campaign->runs()->pluck('id')
        )->pluck('email')->all();

        $this->assertContains('ada@example.com', $emails);
        $this->assertNotContains('bee@example.com', $emails);
        $this->assertNotContains('cee@example.com', $emails);
    }

    public function test_triggers_do_not_fire_twice_for_the_same_cohort(): void
    {
        // Same 09:00 gate as above: without a frozen clock this asserts
        // "0 === 1" before 09:00 and passes for the wrong reason after it.
        $this->freezeMidday();

        $this->volunteer('ada@example.com');

        $campaign = Campaign::create([
            'subject' => 'Thanks',
            'body' => '<p>Hello</p>',
            'audience' => Campaign::AUDIENCE_UPLOADED,
            'status' => Campaign::STATUS_DRAFT,
            'created_by' => User::factory()->create(['role' => User::ROLE_ADMIN])->id,
        ]);

        CampaignTrigger::create([
            'campaign_id' => $campaign->id,
            'type' => CampaignTrigger::TYPE_VOLUNTEER_SIGNUP,
            'offset_days' => 0,
            'enabled' => true,
        ]);

        Artisan::call('campaigns:fire-triggers');
        Artisan::call('campaigns:fire-triggers');

        $this->assertSame(1, CampaignRunRecipient::whereIn(
            'campaign_run_id',
            $campaign->runs()->pluck('id')
        )->where('email', 'ada@example.com')->count());
    }

    /* ----------------------------------------------------------------
     | Newsletter opt-in from the questionnaire
     * ---------------------------------------------------------------- */

    public function test_saying_yes_to_updates_subscribes_to_the_newsletter(): void
    {
        $this->postJson('/api/forms/questionnaire/submit', [
            'full_name' => 'Ada',
            'email' => 'ada@example.com',
            'country' => 'NG',
            'wants_updates' => 'yes',
        ])->assertCreated();

        $this->assertDatabaseHas('newsletter_subscribers', [
            'email' => 'ada@example.com',
        ]);
    }

    public function test_saying_no_does_not_subscribe(): void
    {
        $this->postJson('/api/forms/questionnaire/submit', [
            'full_name' => 'Ada',
            'email' => 'ada@example.com',
            'country' => 'NG',
            'wants_updates' => 'no',
        ])->assertCreated();

        $this->assertDatabaseMissing('newsletter_subscribers', [
            'email' => 'ada@example.com',
        ]);
    }

    public function test_yes_does_not_resurrect_a_previous_unsubscribe(): void
    {
        NewsletterSubscriber::create([
            'email' => 'ada@example.com',
            'name' => 'Ada',
            'unsubscribed_at' => now()->subDay(),
        ]);

        $this->postJson('/api/forms/questionnaire/submit', [
            'full_name' => 'Ada',
            'email' => 'ada@example.com',
            'country' => 'NG',
            'wants_updates' => 'yes',
        ])->assertCreated();

        // Opting out once means opting out until they say otherwise themselves.
        $this->assertNotNull(
            NewsletterSubscriber::firstOrFail()->unsubscribed_at
        );
    }

    /* ----------------------------------------------------------------
     | Partnership enquiries
     * ---------------------------------------------------------------- */

    /**
     * Submit the partner form with every required question answered.
     */
    protected function partnerEnquiry(array $extra = []): void
    {
        $this->postJson('/api/forms/partner/submit', [
            'organization' => 'Sterling Bank',
            'contact_name' => 'Ada',
            'email' => 'ada@example.com',
            'partnership_type' => 'We would like to sponsor a training cohort.',
            'proposal' => 'We would like to sponsor a cohort.',
            ...$extra,
        ])->assertCreated();
    }

    public function test_a_partner_enquiry_is_acknowledged_and_copied_to_the_team(): void
    {
        config(['mail.admin_address' => ['team@kojegroup.com']]);
        Mail::fake();

        $this->partnerEnquiry();

        Mail::assertQueued(PartnerEnquiryReceived::class, function ($mail) {
            // The enquirer gets the acknowledgement; the team gets the BCC.
            // Without the BCC an enquiry sat in the dashboard with nobody told.
            return $mail->hasTo('ada@example.com')
                && $mail->hasBcc('team@kojegroup.com');
        });
    }

    public function test_a_partner_enquiry_still_sends_when_no_admin_address_is_set(): void
    {
        // An empty admin address disables forwarding; it must not take the
        // enquirer's acknowledgement down with it inside the queue worker.
        config(['mail.admin_address' => []]);
        Mail::fake();

        $this->partnerEnquiry();

        Mail::assertQueued(PartnerEnquiryReceived::class);
    }

    /**
     * Mail::fake() never renders the template, so the tests above would pass
     * against a Blade error that kills every one of these emails at queue time
     * — which is exactly what happened to the volunteer email once. Render it.
     */
    public function test_the_partner_email_renders_answers_by_their_labels(): void
    {
        $this->partnerEnquiry([
            'partnership_type' => 'We would like to host an edition at our venue.',
            'timeline' => 'quarter',
        ]);

        $html = (new PartnerEnquiryReceived(
            FormSubmission::latest('id')->firstOrFail()
        ))->render();

        $this->assertStringContainsString('Hi Ada', $html);
        // Free text comes through as written.
        $this->assertStringContainsString('host an edition at our venue', $html);
        // Chosen options must still read as the sentence the enquirer picked,
        // not the slug stored beside it.
        $this->assertStringContainsString('Within the next three months', $html);
        $this->assertStringContainsString('Sterling Bank', $html);
        // Optional questions they skipped are left out entirely.
        $this->assertStringNotContainsString('What is their role', $html);
    }

    public function test_a_partner_enquiry_can_opt_into_the_newsletter(): void
    {
        $this->partnerEnquiry(['wants_updates' => 'yes']);

        $this->assertDatabaseHas('newsletter_subscribers', [
            'email' => 'ada@example.com',
        ]);
    }

    /* ----------------------------------------------------------------
     | A questionnaire reached from a donation invite
     * ---------------------------------------------------------------- */

    public function test_a_questionnaire_inherits_the_event_from_its_donation(): void
    {
        $event = $this->publishedEvent();

        $donation = EventDonation::create([
            'event_id' => $event->id,
            'name' => 'Ada',
            'email' => 'ada@example.com',
            'status' => EventDonation::STATUS_CONFIRMED,
        ]);

        $this->postJson('/api/forms/questionnaire/submit', [
            'full_name' => 'Ada',
            'email' => 'ada@example.com',
            'country' => 'NG',
            'donation_id' => $donation->id,
        ])->assertCreated();

        $submission = FormSubmission::firstOrFail();

        $this->assertSame($donation->id, $submission->donation_id);
        $this->assertSame($event->id, $submission->event_id);
    }
}
