<?php

namespace Tests\Feature;

use App\Mail\EventLifecycleEmail;
use App\Mail\NewsletterWelcome;
use App\Models\Event;
use App\Models\EventEmailLog;
use App\Models\NewsletterSubscriber;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class EmailSystemTest extends TestCase
{
    use RefreshDatabase;

    private function publishedEvent(array $overrides = []): Event
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        return Event::create(array_merge([
            'title' => 'Test Event',
            'starts_at' => now()->addDay(),
            'is_published' => true,
            'created_by' => $admin->id,
        ], $overrides));
    }

    // ---- Newsletter -------------------------------------------------------

    public function test_newsletter_subscribe_queues_welcome_and_sets_token(): void
    {
        Mail::fake();

        $this->postJson('/api/newsletter/subscribe', ['email' => 'sub@example.com', 'name' => 'Sub'])
            ->assertCreated();

        $subscriber = NewsletterSubscriber::where('email', 'sub@example.com')->first();
        $this->assertNotNull($subscriber);
        $this->assertNotNull($subscriber->token, 'a token should be generated');
        $this->assertNotNull($subscriber->welcome_email_sent_at);

        Mail::assertQueued(NewsletterWelcome::class, fn ($m) => $m->hasTo('sub@example.com'));
    }

    public function test_newsletter_welcome_not_sent_twice_for_active_subscriber(): void
    {
        Mail::fake();

        $this->postJson('/api/newsletter/subscribe', ['email' => 'sub@example.com'])->assertCreated();
        // Re-subscribing while still active must not re-send.
        $this->postJson('/api/newsletter/subscribe', ['email' => 'sub@example.com'])->assertOk();

        Mail::assertQueued(NewsletterWelcome::class, 1);
    }

    public function test_unsubscribe_link_marks_subscriber_unsubscribed(): void
    {
        $subscriber = NewsletterSubscriber::create(['email' => 'bye@example.com']);
        $this->assertTrue($subscriber->isSubscribed());

        $this->get('/newsletter/unsubscribe/'.$subscriber->token)->assertOk();

        $this->assertNotNull($subscriber->fresh()->unsubscribed_at);
    }

    public function test_resubscribe_link_reactivates_subscriber(): void
    {
        $subscriber = NewsletterSubscriber::create([
            'email' => 'back@example.com',
            'unsubscribed_at' => now(),
        ]);

        $this->get('/newsletter/resubscribe/'.$subscriber->token)->assertOk();

        $this->assertNull($subscriber->fresh()->unsubscribed_at);
    }

    public function test_invalid_unsubscribe_token_shows_friendly_page(): void
    {
        $this->get('/newsletter/unsubscribe/nonexistent-token')->assertOk();
    }

    // ---- Lifecycle sequence ----------------------------------------------

    public function test_lifecycle_sends_week_reminder_for_event_six_days_out(): void
    {
        Mail::fake();
        $event = $this->publishedEvent(['starts_at' => now()->addDays(6)->setTime(10, 0)]);
        $event->registrations()->create(['name' => 'Reg', 'email' => 'reg@example.com']);

        $this->artisan('events:send-lifecycle')->assertSuccessful();

        Mail::assertQueued(EventLifecycleEmail::class, fn ($m) => $m->type === EventEmailLog::TYPE_REMINDER_WEEK
            && $m->hasTo('reg@example.com'));
        $this->assertDatabaseHas('event_email_logs', ['type' => EventEmailLog::TYPE_REMINDER_WEEK]);
    }

    public function test_lifecycle_sends_day_before_reminder(): void
    {
        Mail::fake();
        // Pinned past the 09:00 default fire time: otherwise this asserts what
        // time the suite happens to run at, not the schedule logic.
        $this->freezeMidday();
        $event = $this->publishedEvent(['starts_at' => now()->addDay()->setTime(10, 0)]);
        $event->registrations()->create(['name' => 'Reg', 'email' => 'reg@example.com']);

        $this->artisan('events:send-lifecycle')->assertSuccessful();

        Mail::assertQueued(EventLifecycleEmail::class, fn ($m) => $m->type === EventEmailLog::TYPE_REMINDER_DAY);
    }

    public function test_lifecycle_sends_thank_you_after_event(): void
    {
        Mail::fake();
        $this->freezeMidday();
        $event = $this->publishedEvent([
            'starts_at' => now()->subDay()->setTime(10, 0),
            'ends_at' => now()->subDay()->setTime(15, 0),
        ]);
        $event->registrations()->create(['name' => 'Reg', 'email' => 'reg@example.com']);

        $this->artisan('events:send-lifecycle')->assertSuccessful();

        Mail::assertQueued(EventLifecycleEmail::class, fn ($m) => $m->type === EventEmailLog::TYPE_THANK_YOU);
    }

    public function test_lifecycle_is_idempotent(): void
    {
        Mail::fake();
        $event = $this->publishedEvent(['starts_at' => now()->addDays(6)->setTime(10, 0)]);
        $event->registrations()->create(['name' => 'Reg', 'email' => 'reg@example.com']);

        $this->artisan('events:send-lifecycle')->assertSuccessful();
        $this->artisan('events:send-lifecycle')->assertSuccessful();

        // Only one week-reminder across two runs.
        Mail::assertQueued(EventLifecycleEmail::class, 1);
    }

    public function test_lifecycle_ignores_unpublished_events(): void
    {
        Mail::fake();
        $event = $this->publishedEvent([
            'starts_at' => now()->addDays(6)->setTime(10, 0),
            'is_published' => false,
        ]);
        $event->registrations()->create(['name' => 'Reg', 'email' => 'reg@example.com']);

        $this->artisan('events:send-lifecycle')->assertSuccessful();

        Mail::assertNothingQueued();
    }
}
