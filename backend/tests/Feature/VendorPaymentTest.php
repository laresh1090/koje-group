<?php

namespace Tests\Feature;

use App\Mail\VendorPaymentReceived;
use App\Models\Event;
use App\Models\Payment;
use App\Models\User;
use App\Models\VendorApplication;
use App\Models\VendorProfile;
use App\Models\VendorStallType;
use App\Services\Payments\PaymentGateway;
use App\Services\VendorApplicationStateMachine;
use App\Services\VendorPaymentService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

/**
 * Money.
 *
 * The security tests come first and matter most: everything else here is a bug,
 * these are someone's money. They are written against a fake gateway so the
 * rules are proven independently of which provider is wired in — which is the
 * point of the PaymentGateway interface.
 */
class VendorPaymentTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
    }

    /**
     * A gateway whose responses the test controls.
     */
    protected function fakeGateway(array $verifyResult = [], bool $signatureValid = true): void
    {
        $gateway = new class($verifyResult, $signatureValid) implements PaymentGateway
        {
            public function __construct(
                protected array $verifyResult,
                protected bool $signatureValid,
            ) {}

            public function name(): string
            {
                return 'fake';
            }

            public function initialize(Payment $payment, string $callbackUrl): array
            {
                return [
                    'authorization_url' => 'https://gateway.test/pay/'.$payment->our_reference,
                    'reference' => 'ref_'.$payment->our_reference,
                ];
            }

            public function verify(string $reference): array
            {
                $payment = Payment::where('provider_reference', $reference)->first();

                return array_merge([
                    'status' => 'success',
                    'amount' => (float) ($payment?->amount ?? 0),
                    'currency' => $payment?->currency ?? 'NGN',
                    'reference' => $reference,
                    'channel' => 'card',
                    'paid_at' => now()->toIso8601String(),
                    'raw' => ['fake' => true],
                ], $this->verifyResult);
            }

            public function validateWebhookSignature(string $payload, ?string $signature): bool
            {
                return $this->signatureValid;
            }
        };

        $this->app->instance(PaymentGateway::class, $gateway);
    }

    protected function service(): VendorPaymentService
    {
        return app(VendorPaymentService::class);
    }

    protected function acceptedApplication(float $fee = 50000): VendorApplication
    {
        $event = Event::create([
            'title' => 'Pop Up Market',
            'starts_at' => now()->addMonth(),
            'is_published' => true,
            'vendor_applications_enabled' => true,
        ]);

        $tier = VendorStallType::create([
            'event_id' => $event->id,
            'name' => 'Standard Table',
            'amount' => $fee,
        ]);

        static $n = 0;
        $n++;

        $profile = VendorProfile::create([
            'user_id' => User::factory()->create()->id,
            'business_name' => "Business {$n}",
            'contact_name' => "Owner {$n}",
            'email' => "vendor{$n}@example.com",
        ]);

        $application = VendorApplication::create([
            'event_id' => $event->id,
            'vendor_profile_id' => $profile->id,
        ]);

        $application->forceFill(['status' => VendorApplication::STATUS_SUBMITTED])->save();

        return app(VendorApplicationStateMachine::class)->transition(
            $application,
            VendorApplication::STATUS_ACCEPTED,
            User::factory()->create(['role' => User::ROLE_ADMIN]),
            extra: ['stall_type_id' => $tier->id],
        );
    }

    // -------------------------------------------------------------- security

    /**
     * RULE 1. The browser saying "paid" proves nothing.
     */
    public function test_an_unverified_callback_cannot_confirm_a_payment(): void
    {
        $this->fakeGateway(['status' => 'failed']);

        $application = $this->acceptedApplication();
        $result = $this->service()->startPayment($application);

        $payment = $this->service()->completeFromReference($result['payment']->provider_reference);

        $this->assertFalse($payment->isConfirmed());
        $this->assertSame(Payment::STATUS_FAILED, $payment->status);
        $this->assertNotSame(
            VendorApplication::STATUS_PAID,
            $application->refresh()->status
        );
    }

    public function test_a_webhook_with_a_bad_signature_is_rejected(): void
    {
        $this->fakeGateway(signatureValid: false);

        $application = $this->acceptedApplication();
        $result = $this->service()->startPayment($application);

        $this->postJson('/api/webhooks/payments', [
            'data' => ['reference' => $result['payment']->provider_reference],
        ])->assertStatus(401);

        $this->assertNotSame(VendorApplication::STATUS_PAID, $application->refresh()->status);
    }

    /**
     * Nothing is ever created from an unauthenticated payload.
     */
    public function test_a_webhook_for_an_unknown_reference_creates_nothing(): void
    {
        $this->fakeGateway();

        $this->postJson('/api/webhooks/payments', [
            'data' => ['reference' => 'not_a_real_reference'],
        ])->assertOk();

        $this->assertDatabaseCount('payments', 0);
    }

    /**
     * Webhook and callback both fire for the same payment. That is the normal
     * case, so it must settle exactly once.
     */
    public function test_a_replayed_webhook_settles_only_once(): void
    {
        $this->fakeGateway();

        $application = $this->acceptedApplication();
        $result = $this->service()->startPayment($application);
        $reference = $result['payment']->provider_reference;

        $payload = ['data' => ['reference' => $reference]];

        $this->postJson('/api/webhooks/payments', $payload)->assertOk();
        $this->postJson('/api/webhooks/payments', $payload)->assertOk();
        $this->postJson('/api/vendor/payments/verify', ['reference' => $reference]);

        $this->assertDatabaseCount('payments', 1);
        $this->assertSame(VendorApplication::STATUS_PAID, $application->refresh()->status);

        // One transition to paid, not three.
        $this->assertSame(
            1,
            $application->transitions()->where('to_status', VendorApplication::STATUS_PAID)->count()
        );

        Mail::assertQueued(VendorPaymentReceived::class, 1);
    }

    /**
     * RULE 2. Underpayment is common with transfers — record it, flag it, do not
     * confirm the vendor.
     */
    public function test_an_amount_mismatch_does_not_confirm_the_vendor(): void
    {
        $this->fakeGateway(['amount' => 100.0]);

        $application = $this->acceptedApplication(50000);
        $result = $this->service()->startPayment($application);

        $payment = $this->service()->completeFromReference($result['payment']->provider_reference);

        $this->assertSame(Payment::STATUS_FAILED, $payment->status);
        $this->assertFalse($payment->isConfirmed());
        $this->assertNotSame(VendorApplication::STATUS_PAID, $application->refresh()->status);
    }

    public function test_a_currency_mismatch_does_not_confirm_the_vendor(): void
    {
        $this->fakeGateway(['currency' => 'USD']);

        $application = $this->acceptedApplication();
        $result = $this->service()->startPayment($application);

        $payment = $this->service()->completeFromReference($result['payment']->provider_reference);

        $this->assertSame(Payment::STATUS_FAILED, $payment->status);
        $this->assertNotSame(VendorApplication::STATUS_PAID, $application->refresh()->status);
    }

    // -------------------------------------------------------------- behaviour

    public function test_a_verified_payment_advances_the_application(): void
    {
        $this->fakeGateway();

        $application = $this->acceptedApplication();
        $result = $this->service()->startPayment($application);

        $payment = $this->service()->completeFromReference($result['payment']->provider_reference);

        $this->assertTrue($payment->isConfirmed());
        $this->assertNotNull($payment->verified_at);
        $this->assertSame(VendorApplication::STATUS_PAID, $application->refresh()->status);

        Mail::assertQueued(VendorPaymentReceived::class);
    }

    public function test_starting_a_payment_twice_reuses_the_pending_attempt(): void
    {
        $this->fakeGateway();

        $application = $this->acceptedApplication();

        $first = $this->service()->startPayment($application);
        $second = $this->service()->startPayment($application);

        $this->assertSame($first['payment']->id, $second['payment']->id);
        $this->assertDatabaseCount('payments', 1);
    }

    public function test_a_payment_cannot_start_after_the_deadline(): void
    {
        $this->fakeGateway();

        $application = $this->acceptedApplication();
        $application->update(['payment_due_at' => now()->subDay()]);

        $this->expectException(ValidationException::class);

        $this->service()->startPayment($application->refresh());
    }

    public function test_a_payment_cannot_start_for_an_unaccepted_application(): void
    {
        $this->fakeGateway();

        $application = $this->acceptedApplication();
        $application->forceFill(['status' => VendorApplication::STATUS_REJECTED])->save();

        $this->expectException(ValidationException::class);

        $this->service()->startPayment($application);
    }

    /**
     * The bank-transfer escape hatch must land in exactly the same end state as
     * a gateway payment, or the two ledgers diverge.
     */
    public function test_a_manual_payment_reaches_the_same_end_state(): void
    {
        $this->fakeGateway();

        $application = $this->acceptedApplication(50000);
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        $payment = $this->service()->recordManualPayment($application, [
            'reference' => 'BANK-TRANSFER-8891',
        ], $admin);

        $this->assertTrue($payment->isConfirmed());
        $this->assertTrue($payment->is_manual);
        $this->assertSame($admin->id, $payment->recorded_by);
        $this->assertSame(VendorApplication::STATUS_PAID, $application->refresh()->status);
    }

    public function test_the_admin_summary_groups_by_currency(): void
    {
        $this->fakeGateway();

        $application = $this->acceptedApplication(50000);
        $result = $this->service()->startPayment($application);
        $this->service()->completeFromReference($result['payment']->provider_reference);

        $this->actingAs(User::factory()->create(['role' => User::ROLE_ADMIN]))
            ->getJson('/api/admin/payments/summary')
            ->assertOk()
            ->assertJsonPath('data.NGN.confirmed_total', 50000);
    }

    // ----------------------------------------------------------------- expiry

    public function test_the_expiry_sweep_releases_unpaid_slots(): void
    {
        $this->fakeGateway();

        $application = $this->acceptedApplication();
        $application->update(['payment_due_at' => now()->subDay()]);

        $this->artisan('vendors:expire-unpaid')->assertSuccessful();

        $this->assertSame(VendorApplication::STATUS_EXPIRED, $application->refresh()->status);
        $this->assertFalse($application->holdsSlot());
    }

    public function test_a_dry_run_changes_nothing(): void
    {
        $this->fakeGateway();

        $application = $this->acceptedApplication();
        $application->update(['payment_due_at' => now()->subDay()]);

        $this->artisan('vendors:expire-unpaid --dry')->assertSuccessful();

        $this->assertSame(
            VendorApplication::STATUS_AWAITING_PAYMENT,
            $application->refresh()->status
        );
    }

    /**
     * Someone sitting on the provider's checkout page must not be expired out
     * from under themselves.
     */
    public function test_a_vendor_mid_checkout_is_not_expired(): void
    {
        $this->fakeGateway();

        $application = $this->acceptedApplication();
        $this->service()->startPayment($application);
        $application->update(['payment_due_at' => now()->subDay()]);

        $this->artisan('vendors:expire-unpaid')->assertSuccessful();

        $this->assertNotSame(VendorApplication::STATUS_EXPIRED, $application->refresh()->status);
    }

    public function test_running_the_sweep_twice_is_a_no_op(): void
    {
        $this->fakeGateway();

        $application = $this->acceptedApplication();
        $application->update(['payment_due_at' => now()->subDay()]);

        $this->artisan('vendors:expire-unpaid')->assertSuccessful();
        $this->artisan('vendors:expire-unpaid')->assertSuccessful();

        $this->assertSame(
            1,
            $application->transitions()->where('to_status', VendorApplication::STATUS_EXPIRED)->count()
        );
    }

    // ------------------------------------------------------------ placeholder

    /**
     * The placeholder stands in until real credentials exist, so the flow must
     * work end to end on it — and it must never be usable in production.
     */
    public function test_the_placeholder_gateway_completes_a_payment(): void
    {
        // No PAYSTACK_SECRET_KEY in the test environment, so the container
        // resolves the placeholder exactly as a developer machine would.
        config(['services.paystack.secret' => null]);

        $application = $this->acceptedApplication(25000);
        $service = app(VendorPaymentService::class);

        $result = $service->startPayment($application);
        $payment = $service->completeFromReference($result['payment']->provider_reference);

        $this->assertTrue($payment->isConfirmed());
        $this->assertSame(VendorApplication::STATUS_PAID, $application->refresh()->status);
    }
}
