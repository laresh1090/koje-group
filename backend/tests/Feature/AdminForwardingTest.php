<?php

namespace Tests\Feature;

use App\Mail\ContactMessageReceived;
use App\Mail\EventRegistrationConfirmation;
use App\Models\Event;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

/**
 * Inbound submissions are BCC'd to the team inbox. The unset-config case matters
 * as much as the happy path: a null MAIL_ADMIN_ADDRESS must yield no BCC rather
 * than a null recipient, which would only blow up later inside the queue worker.
 */
class AdminForwardingTest extends TestCase
{
    use RefreshDatabase;

    private function publishedEvent(): Event
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        return Event::create([
            'title' => 'Forwarding Event',
            'starts_at' => now()->addDays(3),
            'is_published' => true,
            'created_by' => $admin->id,
        ]);
    }

    public function test_registration_confirmation_is_bcc_to_admin(): void
    {
        Mail::fake();
        config(['mail.admin_address' => ['team@kojegroup.com']]);
        $event = $this->publishedEvent();

        $this->postJson("/api/events/{$event->slug}/register", [
            'name' => 'Ada', 'email' => 'ada@example.com',
        ])->assertCreated();

        Mail::assertQueued(
            EventRegistrationConfirmation::class,
            fn ($mail) => $mail->hasTo('ada@example.com')
                && $mail->hasBcc('team@kojegroup.com')
        );
    }

    public function test_contact_message_is_bcc_to_admin(): void
    {
        Mail::fake();
        config(['mail.admin_address' => ['team@kojegroup.com']]);

        $this->postJson('/api/contact', [
            'name' => 'Grace', 'email' => 'grace@example.com', 'message' => 'Hello there',
        ])->assertCreated();

        Mail::assertQueued(
            ContactMessageReceived::class,
            fn ($mail) => $mail->hasTo('grace@example.com')
                && $mail->hasBcc('team@kojegroup.com')
        );
    }

    public function test_multiple_admin_addresses_are_all_bcc(): void
    {
        Mail::fake();
        config(['mail.admin_address' => ['one@kojegroup.com', 'two@kojegroup.com']]);
        $event = $this->publishedEvent();

        $this->postJson("/api/events/{$event->slug}/register", [
            'name' => 'Ada', 'email' => 'ada@example.com',
        ])->assertCreated();

        Mail::assertQueued(
            EventRegistrationConfirmation::class,
            fn ($mail) => $mail->hasBcc('one@kojegroup.com')
                && $mail->hasBcc('two@kojegroup.com')
        );
    }

    public function test_no_bcc_when_admin_address_is_unset(): void
    {
        Mail::fake();
        config(['mail.admin_address' => []]);
        $event = $this->publishedEvent();

        $this->postJson("/api/events/{$event->slug}/register", [
            'name' => 'Ada', 'email' => 'ada@example.com',
        ])->assertCreated();

        Mail::assertQueued(
            EventRegistrationConfirmation::class,
            fn ($mail) => $mail->hasTo('ada@example.com') && $mail->bcc === []
        );
    }

    public function test_blank_and_malformed_env_values_are_discarded(): void
    {
        // Mirrors config/mail.php's parsing of a messy MAIL_ADMIN_ADDRESS.
        $parse = fn (string $raw) => array_values(array_filter(
            array_map('trim', explode(',', $raw)),
            fn (string $a) => $a !== '' && filter_var($a, FILTER_VALIDATE_EMAIL) !== false,
        ));

        $this->assertSame([], $parse(''));
        $this->assertSame([], $parse('   '));
        $this->assertSame([], $parse('not-an-email'));
        $this->assertSame(['a@koje.com'], $parse(' a@koje.com , , nope '));
        $this->assertSame(['a@koje.com', 'b@koje.com'], $parse('a@koje.com,b@koje.com'));
    }
}
