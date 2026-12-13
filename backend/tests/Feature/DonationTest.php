<?php

namespace Tests\Feature;

use App\Mail\DonationReceived;
use App\Models\DonationAccount;
use App\Models\Event;
use App\Models\EventDonation;
use App\Models\User;
use App\Services\DonationAccountResolver;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class DonationTest extends TestCase
{
    use RefreshDatabase;

    private function adminToken(): string
    {
        return User::factory()->create(['role' => User::ROLE_ADMIN])->createToken('t')->plainTextToken;
    }

    private function publishedEvent(array $attributes = []): Event
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        return Event::create([
            'title' => 'Creative Founder Circle',
            'starts_at' => now()->addDays(10),
            'is_published' => true,
            'created_by' => $admin->id,
            ...$attributes,
        ]);
    }

    private function globalAccount(array $attributes = []): DonationAccount
    {
        return DonationAccount::create([
            'currency' => DonationAccount::CURRENCY_NGN,
            'bank_name' => 'Test Bank',
            'account_name' => 'Koje Group',
            'account_number' => '0123456789',
            ...$attributes,
        ]);
    }

    public function test_donations_are_enabled_by_default(): void
    {
        $this->assertTrue($this->publishedEvent()->donations_enabled);
    }

    public function test_volunteers_are_disabled_by_default(): void
    {
        $this->assertFalse($this->publishedEvent()->volunteers_enabled);
    }

    public function test_guest_can_pledge_a_donation(): void
    {
        Mail::fake();
        $event = $this->publishedEvent();
        $account = $this->globalAccount();

        $this->postJson("/api/events/{$event->slug}/donate", [
            'name' => 'Ada',
            'email' => 'Ada@Example.com',
            'pledged_amount' => 25000,
            'currency' => 'NGN',
            'donation_account_id' => $account->id,
            'reference' => 'ADA-001',
        ])->assertCreated();

        $donation = EventDonation::first();

        $this->assertSame('Ada', $donation->name);
        // Lowercased on write: email is the key that links a supporter's records.
        $this->assertSame('ada@example.com', $donation->email);
        $this->assertSame(EventDonation::STATUS_PLEDGED, $donation->status);

        Mail::assertQueued(DonationReceived::class);
    }

    public function test_donation_is_rejected_when_disabled_for_the_event(): void
    {
        $this->globalAccount();
        $event = $this->publishedEvent(['donations_enabled' => false]);

        $this->postJson("/api/events/{$event->slug}/donate", [
            'name' => 'Ada', 'email' => 'ada@example.com',
        ])->assertStatus(422);

        $this->assertSame(0, EventDonation::count());
    }

    public function test_donation_is_rejected_when_no_account_is_configured(): void
    {
        $event = $this->publishedEvent();

        // No accounts exist: there is nowhere for the money to go.
        $this->postJson("/api/events/{$event->slug}/donate", [
            'name' => 'Ada', 'email' => 'ada@example.com',
        ])->assertStatus(422);
    }

    public function test_amount_without_currency_is_rejected(): void
    {
        $this->globalAccount();
        $event = $this->publishedEvent();

        // An amount with no currency is meaningless once NGN and USD coexist.
        $this->postJson("/api/events/{$event->slug}/donate", [
            'name' => 'Ada',
            'email' => 'ada@example.com',
            'pledged_amount' => 100,
        ])->assertStatus(422)->assertJsonValidationErrors('currency');
    }

    public function test_currency_must_match_an_available_account(): void
    {
        $this->globalAccount(); // NGN only
        $event = $this->publishedEvent();

        $this->postJson("/api/events/{$event->slug}/donate", [
            'name' => 'Ada',
            'email' => 'ada@example.com',
            'pledged_amount' => 100,
            'currency' => 'USD',
        ])->assertStatus(422)->assertJsonValidationErrors('currency');
    }

    public function test_unpublished_event_cannot_be_donated_to(): void
    {
        $this->globalAccount();
        $event = $this->publishedEvent(['is_published' => false]);

        $this->postJson("/api/events/{$event->slug}/donate", [
            'name' => 'Ada', 'email' => 'ada@example.com',
        ])->assertNotFound();
    }

    public function test_one_person_may_donate_to_the_same_event_twice(): void
    {
        Mail::fake();
        $this->globalAccount();
        $event = $this->publishedEvent();

        foreach ([1, 2] as $_) {
            $this->postJson("/api/events/{$event->slug}/donate", [
                'name' => 'Ada', 'email' => 'ada@example.com',
            ])->assertCreated();
        }

        // Unlike registration, repeat donations are legitimate.
        $this->assertSame(2, EventDonation::count());
    }

    public function test_event_accounts_win_over_global_accounts(): void
    {
        $event = $this->publishedEvent();
        $this->globalAccount(['account_number' => 'GLOBAL']);
        $this->globalAccount(['event_id' => $event->id, 'account_number' => 'SCOPED']);

        $resolved = app(DonationAccountResolver::class)->forEvent($event);

        // Not a merge: an event that defines accounts wants exactly those.
        $this->assertCount(1, $resolved);
        $this->assertSame('SCOPED', $resolved->first()->account_number);
    }

    public function test_inactive_accounts_are_not_resolved(): void
    {
        $event = $this->publishedEvent();
        $this->globalAccount(['is_active' => false]);

        $this->assertCount(0, app(DonationAccountResolver::class)->forEvent($event));
        $this->assertFalse(app(DonationAccountResolver::class)->canDonate($event));
    }

    public function test_public_event_exposes_resolved_accounts(): void
    {
        $event = $this->publishedEvent();
        $this->globalAccount();

        $this->getJson("/api/events/{$event->slug}")
            ->assertOk()
            ->assertJsonPath('data.donations_enabled', true)
            ->assertJsonCount(1, 'data.donation_accounts');
    }

    public function test_public_event_hides_accounts_when_donations_disabled(): void
    {
        $event = $this->publishedEvent(['donations_enabled' => false]);
        $this->globalAccount();

        $this->getJson("/api/events/{$event->slug}")
            ->assertOk()
            ->assertJsonPath('data.donations_enabled', false)
            ->assertJsonMissingPath('data.donation_accounts');
    }

    public function test_admin_can_manage_donation_accounts(): void
    {
        $token = $this->adminToken();

        $this->withToken($token)->postJson('/api/admin/donation-accounts', [
            'currency' => 'USD',
            'bank_name' => 'Intl Bank',
            'account_name' => 'Koje Group',
            'account_number' => '99887766',
            'extra_details' => 'SWIFT: TESTUS33',
        ])->assertCreated();

        $account = DonationAccount::first();

        $this->withToken($token)
            ->putJson("/api/admin/donation-accounts/{$account->id}", [
                'currency' => 'USD',
                'bank_name' => 'Intl Bank',
                'account_name' => 'Koje Group Ltd',
                'account_number' => '99887766',
            ])->assertOk();

        $this->assertSame('Koje Group Ltd', $account->fresh()->account_name);

        $this->withToken($token)
            ->deleteJson("/api/admin/donation-accounts/{$account->id}")
            ->assertOk();

        $this->assertSame(0, DonationAccount::count());
    }

    public function test_admin_can_confirm_a_donation(): void
    {
        Mail::fake();
        $this->globalAccount();
        $event = $this->publishedEvent();

        $this->postJson("/api/events/{$event->slug}/donate", [
            'name' => 'Ada', 'email' => 'ada@example.com',
        ])->assertCreated();

        $donation = EventDonation::first();

        $this->withToken($this->adminToken())
            ->patchJson("/api/admin/donations/{$donation->id}", [
                'status' => EventDonation::STATUS_CONFIRMED,
            ])->assertOk();

        $this->assertSame(EventDonation::STATUS_CONFIRMED, $donation->fresh()->status);
    }

    public function test_donation_summary_is_grouped_by_currency(): void
    {
        $event = $this->publishedEvent();
        $ngn = $this->globalAccount();
        $usd = $this->globalAccount(['currency' => 'USD', 'account_number' => 'USD1']);

        EventDonation::create([
            'event_id' => $event->id, 'name' => 'A', 'email' => 'a@example.com',
            'pledged_amount' => 10000, 'currency' => 'NGN', 'donation_account_id' => $ngn->id,
            'status' => EventDonation::STATUS_PLEDGED,
        ]);
        EventDonation::create([
            'event_id' => $event->id, 'name' => 'B', 'email' => 'b@example.com',
            'pledged_amount' => 50, 'currency' => 'USD', 'donation_account_id' => $usd->id,
            'status' => EventDonation::STATUS_PLEDGED,
        ]);

        $response = $this->withToken($this->adminToken())
            ->getJson('/api/admin/donations/summary')
            ->assertOk();

        // Two separate rows. NGN 10000 and USD 50 must never become "10050".
        $this->assertCount(2, $response->json('data'));
        $currencies = collect($response->json('data'))->pluck('currency')->sort()->values();
        $this->assertSame(['NGN', 'USD'], $currencies->all());
    }

    /**
     * The flags must survive the admin form. They are only persisted if they are
     * in BOTH the request rules and Event::$fillable — miss either and they are
     * silently dropped with no error.
     */
    public function test_admin_can_toggle_the_supporter_flags(): void
    {
        $token = $this->adminToken();
        $event = $this->publishedEvent();

        $this->withToken($token)
            ->putJson("/api/admin/events/{$event->slug}", [
                'title' => $event->title,
                'starts_at' => $event->starts_at->format('Y-m-d H:i:s'),
                'donations_enabled' => false,
                'volunteers_enabled' => true,
            ])->assertOk();

        $event->refresh();

        $this->assertFalse($event->donations_enabled);
        $this->assertTrue($event->volunteers_enabled);
    }

    public function test_admin_routes_reject_non_admins(): void
    {
        $token = User::factory()->create()->createToken('t')->plainTextToken;

        $this->withToken($token)->getJson('/api/admin/donations')->assertForbidden();
        $this->withToken($token)->getJson('/api/admin/donation-accounts')->assertForbidden();
    }

    /* --- Giving to Koje Group itself, with no event attached -------------- */

    public function test_guest_can_donate_without_an_event(): void
    {
        Mail::fake();
        $account = $this->globalAccount();

        $this->postJson('/api/donate', [
            'name' => 'Ada',
            'email' => 'ada@example.com',
            'pledged_amount' => 25000,
            'currency' => 'NGN',
            'donation_account_id' => $account->id,
        ])->assertCreated();

        $donation = EventDonation::latest('id')->firstOrFail();

        $this->assertNull($donation->event_id);
        $this->assertSame(EventDonation::STATUS_PLEDGED, $donation->status);
        Mail::assertQueued(DonationReceived::class);
    }

    /**
     * Mail::fake() never renders the template, so the test above would pass
     * against a Blade error. The template dereferences `$event`, which is null
     * here — render it to prove that path works.
     */
    public function test_the_receipt_renders_without_an_event(): void
    {
        $account = $this->globalAccount();

        $donation = EventDonation::create([
            'event_id' => null,
            'name' => 'Ada',
            'email' => 'ada@example.com',
            'pledged_amount' => 25000,
            'currency' => 'NGN',
            'donation_account_id' => $account->id,
            'status' => EventDonation::STATUS_PLEDGED,
        ]);

        $html = (new DonationReceived($donation))->render();

        $this->assertStringContainsString('Hi Ada', $html);
        $this->assertStringContainsString('Test Bank', $html);
    }

    public function test_a_general_donation_cannot_use_an_event_scoped_account(): void
    {
        $event = $this->publishedEvent();
        $scoped = $this->globalAccount(['event_id' => $event->id]);

        $this->postJson('/api/donate', [
            'name' => 'Ada',
            'email' => 'ada@example.com',
            'donation_account_id' => $scoped->id,
        ])->assertUnprocessable();
    }

    public function test_the_public_accounts_endpoint_lists_only_global_accounts(): void
    {
        $event = $this->publishedEvent();
        $global = $this->globalAccount();
        $this->globalAccount(['event_id' => $event->id, 'account_number' => '9999999999']);

        $this->getJson('/api/donation-accounts')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $global->id);
    }

    public function test_per_event_reporting_ignores_general_donations(): void
    {
        Mail::fake();
        $event = $this->publishedEvent();
        $account = $this->globalAccount();

        $this->postJson("/api/events/{$event->slug}/donate", [
            'name' => 'Ada', 'email' => 'ada@example.com', 'donation_account_id' => $account->id,
        ])->assertCreated();

        $this->postJson('/api/donate', [
            'name' => 'Bola', 'email' => 'bola@example.com', 'donation_account_id' => $account->id,
        ])->assertCreated();

        $this->withToken($this->adminToken())
            ->getJson("/api/admin/events/{$event->slug}/donations")
            ->assertOk()
            ->assertJsonCount(1, 'data');
    }
}
