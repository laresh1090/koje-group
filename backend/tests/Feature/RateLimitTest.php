<?php

namespace Tests\Feature;

use App\Models\Event;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;
use Tests\TestCase;

/**
 * Throttles on the endpoints anyone can reach without logging in.
 *
 * The point of these limits is to stop scripted traffic without getting in a
 * real person's way, so both halves are worth pinning: the limit bites, and
 * ordinary use stays under it.
 */
class RateLimitTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        // Counters live in the cache and would otherwise leak between tests.
        RateLimiter::clear('contact');
    }

    private function event(): Event
    {
        return Event::create([
            'title' => 'Founder Summit',
            'starts_at' => now()->addWeek(),
            'is_published' => true,
            'created_by' => User::factory()->create(['role' => User::ROLE_ADMIN])->id,
        ]);
    }

    public function test_contact_form_blocks_a_flood(): void
    {
        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/contact', [
                'name' => 'Ada',
                'email' => "ada{$i}@example.com",
                'message' => 'Hello there, this is a message.',
            ])->assertCreated();
        }

        // Sixth in the same minute is refused.
        $this->postJson('/api/contact', [
            'name' => 'Ada',
            'email' => 'ada99@example.com',
            'message' => 'Hello there, this is a message.',
        ])->assertStatus(429);
    }

    public function test_login_throttles_password_guessing(): void
    {
        User::factory()->create([
            'email' => 'admin@example.com',
            'password' => bcrypt('correct-horse'),
        ]);

        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/login', [
                'email' => 'admin@example.com',
                'password' => "guess-{$i}",
            ])->assertStatus(422);
        }

        // Blocked before a sixth guess is even checked — and the right password
        // is refused too, which is the point: the account is shielded.
        $this->postJson('/api/login', [
            'email' => 'admin@example.com',
            'password' => 'correct-horse',
        ])->assertStatus(429);
    }

    public function test_guessing_one_account_does_not_lock_out_another(): void
    {
        User::factory()->create(['email' => 'victim@example.com']);
        User::factory()->create([
            'email' => 'bystander@example.com',
            'password' => bcrypt('correct-horse'),
        ]);

        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/login', [
                'email' => 'victim@example.com',
                'password' => "guess-{$i}",
            ]);
        }

        // The per-email key is exhausted, but the per-IP allowance (20) is not,
        // so an unrelated person on the same network still gets in.
        $this->postJson('/api/login', [
            'email' => 'bystander@example.com',
            'password' => 'correct-horse',
        ])->assertOk();
    }

    public function test_a_household_can_all_register_for_one_event(): void
    {
        $event = $this->event();

        // Four people behind one router signing up together is ordinary, not
        // an attack. The limit must not turn that into a support ticket.
        foreach (['ada', 'grace', 'alan', 'edsger'] as $name) {
            $this->postJson("/api/events/{$event->slug}/register", [
                'name' => ucfirst($name),
                'email' => "{$name}@example.com",
            ])->assertCreated();
        }

        $this->assertDatabaseCount('event_registrations', 4);
    }

    public function test_scripted_registrations_are_cut_off(): void
    {
        $event = $this->event();

        for ($i = 0; $i < 10; $i++) {
            $this->postJson("/api/events/{$event->slug}/register", [
                'name' => "Bot {$i}",
                'email' => "bot{$i}@example.com",
            ])->assertCreated();
        }

        $this->postJson("/api/events/{$event->slug}/register", [
            'name' => 'Bot 11',
            'email' => 'bot11@example.com',
        ])->assertStatus(429);

        // The ten that got through are real registrations; only the excess is
        // refused, so a burst never costs legitimate sign-ups.
        $this->assertDatabaseCount('event_registrations', 10);
    }
}
