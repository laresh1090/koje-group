<?php

namespace Tests\Feature;

use App\Mail\EventRegistrationConfirmation;
use App\Mail\EventRegistrationFollowUp;
use App\Models\Event;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class EventFlowTest extends TestCase
{
    use RefreshDatabase;

    private function admin(): User
    {
        return User::factory()->create(['role' => User::ROLE_ADMIN]);
    }

    public function test_public_can_list_only_published_events(): void
    {
        $admin = $this->admin();
        Event::create(['title' => 'Published', 'starts_at' => now()->addDay(), 'is_published' => true, 'created_by' => $admin->id]);
        Event::create(['title' => 'Draft', 'starts_at' => now()->addDay(), 'is_published' => false, 'created_by' => $admin->id]);

        $this->getJson('/api/events')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.title', 'Published');
    }

    public function test_a_running_multi_day_event_is_still_upcoming(): void
    {
        $admin = $this->admin();
        // Started yesterday, ends tomorrow — in progress, not past.
        Event::create([
            'title' => 'Running', 'starts_at' => now()->subDay(), 'ends_at' => now()->addDay(),
            'is_published' => true, 'created_by' => $admin->id,
        ]);

        $this->getJson('/api/events?upcoming=1')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.title', 'Running');

        $this->getJson('/api/events?past=1')
            ->assertOk()
            ->assertJsonCount(0, 'data');
    }

    public function test_a_finished_event_moves_to_past(): void
    {
        $admin = $this->admin();
        Event::create([
            'title' => 'Over', 'starts_at' => now()->subDays(3), 'ends_at' => now()->subDay(),
            'is_published' => true, 'created_by' => $admin->id,
        ]);

        $this->getJson('/api/events?past=1')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.title', 'Over')
            ->assertJsonPath('data.0.has_ended', true);

        $this->getJson('/api/events?upcoming=1')
            ->assertOk()
            ->assertJsonCount(0, 'data');
    }

    public function test_list_reports_registration_state_per_event(): void
    {
        $admin = $this->admin();
        Event::create([
            'title' => 'Closed by hand', 'starts_at' => now()->addWeek(),
            'registrations_closed' => true, 'is_published' => true, 'created_by' => $admin->id,
        ]);

        // The card reads these to label its button — an upcoming event closed by
        // hand must not still say "Register Now".
        $this->getJson('/api/events?upcoming=1')
            ->assertOk()
            ->assertJsonPath('data.0.accepts_registrations', false)
            ->assertJsonPath('data.0.registration_closed_reason', 'closed')
            ->assertJsonPath('data.0.has_ended', false);
    }

    public function test_an_event_that_has_started_but_not_finished_is_still_open(): void
    {
        $admin = $this->admin();
        Event::create([
            'title' => 'Happening now',
            'starts_at' => now()->subHours(2),
            'ends_at' => now()->addHours(3),
            'is_published' => true,
            'created_by' => $admin->id,
        ]);

        // Mid-run: registration stays open until the event actually ends, and
        // has_ended stays false — the card uses it to decide whether to offer
        // feedback, which must not appear while the event is still running.
        $this->getJson('/api/events?upcoming=1')
            ->assertOk()
            ->assertJsonPath('data.0.has_ended', false)
            ->assertJsonPath('data.0.accepts_registrations', true)
            ->assertJsonPath('data.0.registration_closed_reason', null);
    }

    public function test_admin_can_create_event_with_auto_slug(): void
    {
        $token = $this->admin()->createToken('t')->plainTextToken;

        $res = $this->withToken($token)->postJson('/api/admin/events', [
            'title' => 'Koje Fashion Show!',
            'starts_at' => now()->addDays(5)->toDateTimeString(),
            'is_published' => true,
            'expectations' => ['A great show'],
        ]);

        $res->assertCreated()->assertJsonPath('data.slug', 'koje-fashion-show');
        $this->assertDatabaseHas('events', ['slug' => 'koje-fashion-show']);
    }

    public function test_non_admin_cannot_create_event(): void
    {
        $token = User::factory()->create(['role' => User::ROLE_USER])->createToken('t')->plainTextToken;

        $this->withToken($token)->postJson('/api/admin/events', [
            'title' => 'X', 'starts_at' => now()->addDay()->toDateTimeString(),
        ])->assertForbidden();
    }

    public function test_guest_registration_queues_confirmation_email(): void
    {
        Mail::fake();
        $admin = $this->admin();
        $event = Event::create(['title' => 'Meetup', 'starts_at' => now()->addDay(), 'is_published' => true, 'created_by' => $admin->id]);

        $this->postJson("/api/events/{$event->slug}/register", [
            'name' => 'Ada Lovelace',
            'email' => 'ada@example.com',
        ])->assertCreated();

        $this->assertDatabaseHas('event_registrations', [
            'event_id' => $event->id,
            'email' => 'ada@example.com',
        ]);
        Mail::assertQueued(EventRegistrationConfirmation::class, fn ($m) => $m->hasTo('ada@example.com'));
    }

    public function test_duplicate_registration_is_rejected(): void
    {
        $admin = $this->admin();
        $event = Event::create(['title' => 'Meetup', 'starts_at' => now()->addDay(), 'is_published' => true, 'created_by' => $admin->id]);
        $event->registrations()->create(['name' => 'Ada', 'email' => 'ada@example.com']);

        $this->postJson("/api/events/{$event->slug}/register", [
            'name' => 'Ada', 'email' => 'ada@example.com',
        ])->assertStatus(422);
    }

    public function test_registration_is_refused_once_closed_by_hand(): void
    {
        $event = Event::create([
            'title' => 'Closed Early',
            'starts_at' => now()->addWeek(),
            'is_published' => true,
            'registrations_closed' => true,
            'created_by' => $this->admin()->id,
        ]);

        // Still upcoming, but the team stopped taking names.
        $this->postJson("/api/events/{$event->slug}/register", [
            'name' => 'Ada',
            'email' => 'ada@example.com',
        ])->assertStatus(422)->assertJsonValidationErrors('event');

        $this->assertDatabaseCount('event_registrations', 0);
    }

    public function test_registration_is_refused_after_the_closing_time(): void
    {
        $event = Event::create([
            'title' => 'Doors Shut Yesterday',
            'starts_at' => now()->addWeek(),
            'registration_closes_at' => now()->subDay(),
            'is_published' => true,
            'created_by' => $this->admin()->id,
        ]);

        $this->postJson("/api/events/{$event->slug}/register", [
            'name' => 'Ada',
            'email' => 'ada@example.com',
        ])->assertStatus(422)->assertJsonValidationErrors('event');
    }

    public function test_registration_is_refused_for_an_event_that_has_ended(): void
    {
        $event = Event::create([
            'title' => 'Last Year',
            'starts_at' => now()->subDays(3),
            'ends_at' => now()->subDays(2),
            'is_published' => true,
            'created_by' => $this->admin()->id,
        ]);

        // The frontend hides the button, but nothing stopped a direct POST
        // before the server-side gate existed.
        $this->postJson("/api/events/{$event->slug}/register", [
            'name' => 'Ada',
            'email' => 'ada@example.com',
        ])->assertStatus(422)->assertJsonValidationErrors('event');

        $this->assertTrue($event->hasEnded());
        $this->assertFalse($event->acceptsRegistrations());
    }

    public function test_an_event_with_no_end_time_goes_past_on_its_start(): void
    {
        $event = Event::create([
            'title' => 'One Moment',
            'starts_at' => now()->subHour(),
            'is_published' => true,
            'created_by' => $this->admin()->id,
        ]);

        $this->assertTrue($event->hasEnded());

        // An event running right now — started, no end time recorded — is not
        // past until its start time passes, so this one is closed.
        $live = Event::create([
            'title' => 'Later Today',
            'starts_at' => now()->addHour(),
            'is_published' => true,
            'created_by' => $this->admin()->id,
        ]);

        $this->assertFalse($live->hasEnded());
        $this->assertTrue($live->acceptsRegistrations());
    }

    public function test_reopening_registration_takes_sign_ups_again(): void
    {
        Mail::fake();
        $event = Event::create([
            'title' => 'Someone Dropped Out',
            'starts_at' => now()->addWeek(),
            'is_published' => true,
            'registrations_closed' => true,
            'created_by' => $this->admin()->id,
        ]);

        $event->update(['registrations_closed' => false]);

        $this->postJson("/api/events/{$event->slug}/register", [
            'name' => 'Grace',
            'email' => 'grace@example.com',
        ])->assertCreated();
    }

    public function test_registration_is_allowed_past_capacity(): void
    {
        Mail::fake();
        $admin = $this->admin();
        $event = Event::create([
            'title' => 'Small Room',
            'starts_at' => now()->addDay(),
            'capacity' => 1,
            'is_published' => true,
            'created_by' => $admin->id,
        ]);
        $event->registrations()->create(['name' => 'Ada', 'email' => 'ada@example.com']);

        // Capacity is a planning number, not a door policy — the event reports
        // itself full, and still takes the registration.
        $this->assertTrue($event->fresh()->isFull());

        $this->postJson("/api/events/{$event->slug}/register", [
            'name' => 'Grace Hopper',
            'email' => 'grace@example.com',
        ])->assertCreated();

        $this->assertDatabaseHas('event_registrations', [
            'event_id' => $event->id,
            'email' => 'grace@example.com',
        ]);
    }

    public function test_admin_can_see_registrants(): void
    {
        $admin = $this->admin();
        $event = Event::create(['title' => 'Meetup', 'starts_at' => now()->addDay(), 'is_published' => true, 'created_by' => $admin->id]);
        $event->registrations()->create(['name' => 'Ada', 'email' => 'ada@example.com']);
        $token = $admin->createToken('t')->plainTextToken;

        $this->withToken($token)->getJson("/api/admin/events/{$event->slug}/registrations")
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.email', 'ada@example.com');
    }

    public function test_followup_command_queues_reminder_for_upcoming_event(): void
    {
        Mail::fake();
        config(['app.event_followup_days_before' => 2]);
        $admin = $this->admin();
        $event = Event::create(['title' => 'Soon', 'starts_at' => now()->addDay(), 'is_published' => true, 'created_by' => $admin->id]);
        $reg = $event->registrations()->create(['name' => 'Ada', 'email' => 'ada@example.com']);

        $this->artisan('events:send-followups')->assertSuccessful();

        Mail::assertQueued(EventRegistrationFollowUp::class, fn ($m) => $m->hasTo('ada@example.com'));
        $this->assertNotNull($reg->fresh()->followup_email_sent_at);
    }

    public function test_followup_not_sent_twice(): void
    {
        Mail::fake();
        $admin = $this->admin();
        $event = Event::create(['title' => 'Soon', 'starts_at' => now()->addDay(), 'is_published' => true, 'created_by' => $admin->id]);
        $event->registrations()->create([
            'name' => 'Ada', 'email' => 'ada@example.com', 'followup_email_sent_at' => now(),
        ]);

        $this->artisan('events:send-followups')->assertSuccessful();

        Mail::assertNothingQueued();
    }
}
