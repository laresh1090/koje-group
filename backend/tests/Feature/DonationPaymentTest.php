<?php

namespace Tests\Feature;

use App\Models\Event;
use App\Models\EventDonation;
use App\Models\Payment;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/**
 * Paying a donation by card or transfer.
 *
 * The tests that matter here are the ones about NOT confirming: a browser
 * callback, a failed payment and a mismatched amount must all leave the
 * donation unconfirmed. The happy path is the easy half.
 */
class DonationPaymentTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        // A secret key is what binds the real gateway; without one the
        // placeholder answers and none of this would exercise Paystack.
        config()->set('services.paystack.secret', 'sk_test_fake');
    }

    /** Events have no factory in this codebase; the suite builds them directly. */
    protected function event(array $attributes = []): Event
    {
        return Event::create(array_merge([
            'title' => 'Pop Up Market — Test Edition',
            'starts_at' => now()->addMonth(),
            'ends_at' => now()->addMonth()->addHours(8),
            'is_published' => true,
            'donations_enabled' => true,
        ], $attributes));
    }

    /** Paystack's initialize response. */
    protected function fakeInit(string $reference = 'ps_ref_1'): void
    {
        Http::fake([
            'api.paystack.co/transaction/initialize' => Http::response([
                'status' => true,
                'data' => [
                    'authorization_url' => 'https://checkout.paystack.com/'.$reference,
                    'reference' => $reference,
                ],
            ]),
        ]);
    }

    /** Paystack's verify response, in kobo as the real one is. */
    protected function fakeVerify(float $naira, string $status = 'success', string $currency = 'NGN'): void
    {
        Http::fake([
            'api.paystack.co/transaction/verify/*' => Http::response([
                'status' => true,
                'data' => [
                    'status' => $status,
                    'amount' => (int) round($naira * 100),
                    'currency' => $currency,
                    'reference' => 'ps_ref_1',
                    'channel' => 'card',
                    'paid_at' => now()->toIso8601String(),
                ],
            ]),
        ]);
    }

    public function test_it_starts_a_general_donation_payment(): void
    {
        $this->fakeInit();

        $response = $this->postJson('/api/donate/pay', [
            'name' => 'Ada Donor',
            'email' => 'ada@example.com',
            'amount' => 10000,
            'currency' => 'NGN',
        ]);

        $response->assertCreated()
            ->assertJsonPath('data.authorization_url', 'https://checkout.paystack.com/ps_ref_1');

        $donation = EventDonation::sole();

        // Created but NOT confirmed: nothing has been verified yet.
        $this->assertSame(EventDonation::STATUS_PLEDGED, $donation->status);
        $this->assertNull($donation->event_id);
        $this->assertSame(Payment::STATUS_PENDING, Payment::sole()->status);
    }

    public function test_it_attaches_the_donation_to_an_event(): void
    {
        $this->fakeInit();

        $event = $this->event();

        $this->postJson('/api/donate/pay', [
            'name' => 'Ada Donor',
            'email' => 'ada@example.com',
            'amount' => 5000,
            'currency' => 'NGN',
            'event_slug' => $event->slug,
        ])->assertCreated();

        $this->assertSame($event->id, EventDonation::sole()->event_id);
    }

    public function test_it_refuses_an_event_with_donations_turned_off(): void
    {
        $event = $this->event(['donations_enabled' => false]);

        $this->postJson('/api/donate/pay', [
            'name' => 'Ada Donor',
            'email' => 'ada@example.com',
            'amount' => 5000,
            'currency' => 'NGN',
            'event_slug' => $event->slug,
        ])->assertStatus(422)->assertJsonValidationErrors('event_slug');

        $this->assertSame(0, EventDonation::count());
    }

    public function test_it_refuses_an_unpublished_event(): void
    {
        $event = $this->event(['is_published' => false]);

        $this->postJson('/api/donate/pay', [
            'name' => 'Ada Donor',
            'email' => 'ada@example.com',
            'amount' => 5000,
            'currency' => 'NGN',
            'event_slug' => $event->slug,
        ])->assertStatus(422)->assertJsonValidationErrors('event_slug');
    }

    public function test_a_verified_payment_confirms_the_donation(): void
    {
        $this->fakeInit();

        $this->postJson('/api/donate/pay', [
            'name' => 'Ada Donor',
            'email' => 'ada@example.com',
            'amount' => 10000,
            'currency' => 'NGN',
        ])->assertCreated();

        $this->fakeVerify(10000);

        $this->postJson('/api/donate/verify', [
            'reference' => Payment::sole()->our_reference,
        ])->assertOk()->assertJsonPath('data.paid', true);

        $this->assertSame(EventDonation::STATUS_CONFIRMED, EventDonation::sole()->status);
        $this->assertSame(Payment::STATUS_SUCCESS, Payment::sole()->status);
    }

    public function test_a_failed_payment_does_not_confirm_the_donation(): void
    {
        $this->fakeInit();

        $this->postJson('/api/donate/pay', [
            'name' => 'Ada Donor',
            'email' => 'ada@example.com',
            'amount' => 10000,
            'currency' => 'NGN',
        ])->assertCreated();

        $this->fakeVerify(10000, status: 'failed');

        $this->postJson('/api/donate/verify', [
            'reference' => Payment::sole()->our_reference,
        ])->assertOk()->assertJsonPath('data.paid', false);

        $this->assertSame(EventDonation::STATUS_PLEDGED, EventDonation::sole()->status);
        $this->assertSame(Payment::STATUS_FAILED, Payment::sole()->status);
    }

    public function test_an_underpayment_is_recorded_but_not_confirmed(): void
    {
        $this->fakeInit();

        $this->postJson('/api/donate/pay', [
            'name' => 'Ada Donor',
            'email' => 'ada@example.com',
            'amount' => 10000,
            'currency' => 'NGN',
        ])->assertCreated();

        // Paystack says success, but for less than was initialised.
        $this->fakeVerify(2000);

        $this->postJson('/api/donate/verify', [
            'reference' => Payment::sole()->our_reference,
        ])->assertOk()->assertJsonPath('data.paid', false);

        $this->assertSame(EventDonation::STATUS_PLEDGED, EventDonation::sole()->status);
        $this->assertSame(Payment::STATUS_FAILED, Payment::sole()->status);
    }

    public function test_a_wrong_currency_is_not_confirmed(): void
    {
        $this->fakeInit();

        $this->postJson('/api/donate/pay', [
            'name' => 'Ada Donor',
            'email' => 'ada@example.com',
            'amount' => 10000,
            'currency' => 'NGN',
        ])->assertCreated();

        $this->fakeVerify(10000, currency: 'USD');

        $this->postJson('/api/donate/verify', [
            'reference' => Payment::sole()->our_reference,
        ])->assertOk()->assertJsonPath('data.paid', false);

        $this->assertSame(EventDonation::STATUS_PLEDGED, EventDonation::sole()->status);
    }

    public function test_an_unknown_reference_is_not_invented(): void
    {
        $this->postJson('/api/donate/verify', [
            'reference' => 'not_a_real_reference',
        ])->assertNotFound();

        $this->assertSame(0, Payment::count());
        $this->assertSame(0, EventDonation::count());
    }

    public function test_verifying_twice_settles_once(): void
    {
        $this->fakeInit();

        $this->postJson('/api/donate/pay', [
            'name' => 'Ada Donor',
            'email' => 'ada@example.com',
            'amount' => 10000,
            'currency' => 'NGN',
        ])->assertCreated();

        $this->fakeVerify(10000);
        $reference = Payment::sole()->our_reference;

        $this->postJson('/api/donate/verify', ['reference' => $reference])->assertOk();
        $confirmedAt = Payment::sole()->verified_at;

        $this->postJson('/api/donate/verify', ['reference' => $reference])
            ->assertOk()
            ->assertJsonPath('data.paid', true);

        // Same settlement, not a second one.
        $this->assertEquals($confirmedAt, Payment::sole()->verified_at);
        $this->assertSame(1, Payment::count());
        $this->assertSame(1, EventDonation::count());
    }

    public function test_it_refuses_politely_when_no_gateway_is_configured(): void
    {
        // What production looked like before the keys were added: the
        // PlaceholderGateway guard would throw, which is right, but a donor
        // should be told to transfer rather than shown a 500.
        config()->set('services.paystack.secret', null);

        $this->postJson('/api/donate/pay', [
            'name' => 'Ada Donor',
            'email' => 'ada@example.com',
            'amount' => 10000,
            'currency' => 'NGN',
        ])->assertStatus(422)->assertJsonValidationErrors('payment');

        $this->assertSame(0, EventDonation::count());
        $this->assertSame(0, Payment::count());
    }

    public function test_it_refuses_politely_in_production_with_no_gateway(): void
    {
        /* The real production case, and the one the test above missed: with the
           app in production AND no key, PlaceholderGateway's constructor
           throws. Injecting the service into the controller signature built the
           gateway before any controller code ran, so that throw surfaced as a
           500 no guard could prevent. Resolving it after the check fixes that,
           and only an environment set to production proves it. */
        config()->set('services.paystack.secret', null);
        app()->detectEnvironment(fn () => 'production');

        $this->postJson('/api/donate/pay', [
            'name' => 'Ada Donor',
            'email' => 'ada@example.com',
            'amount' => 10000,
            'currency' => 'NGN',
        ])->assertStatus(422)->assertJsonValidationErrors('payment');

        $this->postJson('/api/donate/verify', ['reference' => 'anything'])
            ->assertStatus(404);

        $this->assertSame(0, Payment::count());
    }

    public function test_it_offers_bank_transfer_as_well_as_card(): void
    {
        /* The donate page tells donors they can pay by transfer, and that
           promise depends on this array reaching Paystack. Bank transfer is
           the one that matters: Paystack issues an account number and confirms
           the money itself, which is what makes a transfer reconcile without
           anybody reading a bank statement. */
        $this->fakeInit();

        $this->postJson('/api/donate/pay', [
            'name' => 'Ada Donor',
            'email' => 'ada@example.com',
            'amount' => 10000,
            'currency' => 'NGN',
        ])->assertCreated();

        Http::assertSent(function ($request) {
            if (! str_contains($request->url(), 'transaction/initialize')) {
                return false;
            }

            $channels = $request->data()['channels'] ?? [];

            return in_array('card', $channels, true)
                && in_array('bank_transfer', $channels, true);
        });
    }

    public function test_it_rejects_an_amount_below_the_minimum(): void
    {
        $this->postJson('/api/donate/pay', [
            'name' => 'Ada Donor',
            'email' => 'ada@example.com',
            'amount' => 5,
            'currency' => 'NGN',
        ])->assertStatus(422)->assertJsonValidationErrors('amount');
    }

    public function test_it_rejects_a_currency_the_gateway_cannot_settle(): void
    {
        $this->postJson('/api/donate/pay', [
            'name' => 'Ada Donor',
            'email' => 'ada@example.com',
            'amount' => 10000,
            'currency' => 'USD',
        ])->assertStatus(422)->assertJsonValidationErrors('currency');
    }

    public function test_the_webhook_confirms_a_donation(): void
    {
        $this->fakeInit();

        $this->postJson('/api/donate/pay', [
            'name' => 'Ada Donor',
            'email' => 'ada@example.com',
            'amount' => 10000,
            'currency' => 'NGN',
        ])->assertCreated();

        $this->fakeVerify(10000);

        $body = json_encode(['event' => 'charge.success', 'data' => ['reference' => 'ps_ref_1']]);
        $signature = hash_hmac('sha512', $body, 'sk_test_fake');

        $this->call(
            'POST',
            '/api/webhooks/payments',
            server: [
                'CONTENT_TYPE' => 'application/json',
                'HTTP_X_PAYSTACK_SIGNATURE' => $signature,
            ],
            content: $body,
        )->assertOk();

        $this->assertSame(EventDonation::STATUS_CONFIRMED, EventDonation::sole()->status);
    }

    public function test_the_webhook_rejects_a_forged_signature(): void
    {
        $this->fakeInit();

        $this->postJson('/api/donate/pay', [
            'name' => 'Ada Donor',
            'email' => 'ada@example.com',
            'amount' => 10000,
            'currency' => 'NGN',
        ])->assertCreated();

        $body = json_encode(['event' => 'charge.success', 'data' => ['reference' => 'ps_ref_1']]);

        $this->call(
            'POST',
            '/api/webhooks/payments',
            server: [
                'CONTENT_TYPE' => 'application/json',
                'HTTP_X_PAYSTACK_SIGNATURE' => 'obviously-not-the-real-signature',
            ],
            content: $body,
        )->assertStatus(401);

        $this->assertSame(EventDonation::STATUS_PLEDGED, EventDonation::sole()->status);
    }
}
