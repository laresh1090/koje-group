<?php

namespace App\Services;

use App\Mail\VendorPaymentReceived;
use App\Models\Payment;
use App\Models\User;
use App\Models\VendorApplication;
use App\Models\VendorApplicationEvent;
use App\Services\Payments\PaymentGateway;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;

/**
 * Taking a participation fee, and deciding when it counts.
 *
 * TWO RULES GOVERN EVERYTHING HERE. Neither is negotiable.
 *
 * 1. THE CLIENT NEVER DECIDES THAT A PAYMENT SUCCEEDED. A browser callback is a
 *    hint that triggers verification, nothing more. Status becomes success only
 *    after a server-side verify, or a webhook whose signature we checked.
 *    Trusting the redirect is a forged-payment hole.
 *
 * 2. THE AMOUNT MUST MATCH. A gateway-reported amount that differs from what the
 *    vendor owes records the payment and flags it — it does NOT confirm the
 *    vendor. Underpayment via transfer is common enough that this will fire in
 *    real life.
 */
class VendorPaymentService
{
    public function __construct(
        protected PaymentGateway $gateway,
        protected VendorApplicationStateMachine $machine,
    ) {}

    /**
     * Begin a payment and return where to send the vendor.
     *
     * @return array{payment: Payment, authorization_url: string}
     *
     * @throws ValidationException
     */
    public function startPayment(VendorApplication $application, ?User $actor = null): array
    {
        $payable = [
            VendorApplication::STATUS_ACCEPTED,
            VendorApplication::STATUS_AWAITING_PAYMENT,
        ];

        if (! in_array($application->status, $payable, true)) {
            throw ValidationException::withMessages([
                'status' => ['This application is not awaiting payment.'],
            ]);
        }

        $amount = (float) $application->effectiveFee();

        if ($amount <= 0) {
            throw ValidationException::withMessages([
                'amount' => ['There is nothing to pay for this application.'],
            ]);
        }

        // Deliberately blocked rather than quietly allowed: paying into an
        // expired hold would take money for a stall that may already be gone.
        if ($application->payment_due_at?->isPast()) {
            throw ValidationException::withMessages([
                'payment_due_at' => ['The payment window for this application has closed. Please contact us.'],
            ]);
        }

        $application->loadMissing('profile');

        // Reuse a pending attempt rather than minting a second one: a vendor who
        // abandons checkout and comes back should not litter the ledger with
        // half-payments that all have to be reconciled later.
        $payment = Payment::query()
            ->where('payable_type', $application->getMorphClass())
            ->where('payable_id', $application->id)
            ->where('status', Payment::STATUS_PENDING)
            ->latest()
            ->first();

        if (! $payment || (float) $payment->amount !== $amount) {
            // The row is written BEFORE the gateway is called, so a network
            // failure still leaves a traceable record — the same claim-first
            // ordering SendEventLifecycleEmails uses.
            $payment = Payment::create([
                'payable_type' => $application->getMorphClass(),
                'payable_id' => $application->id,
                'user_id' => $actor?->id ?? $application->profile?->user_id,
                'email' => $application->profile?->email,
                'provider' => $this->gateway->name(),
                'our_reference' => Payment::newReference('koje_vnd'),
                'amount' => $amount,
                'currency' => $application->fee_currency ?? 'NGN',
            ]);
        }

        $result = $this->gateway->initialize($payment, $this->callbackUrl());

        $payment->update(['provider_reference' => $result['reference']]);

        return [
            'payment' => $payment->refresh(),
            'authorization_url' => $result['authorization_url'],
        ];
    }

    /**
     * Verify a reference with the provider and, if it is genuinely paid, advance
     * the application.
     *
     * Safe to call repeatedly: the browser callback and the webhook both land
     * here for the same payment, which is the normal case rather than an error.
     */
    public function completeFromReference(string $reference): ?Payment
    {
        $payment = Payment::where('provider_reference', $reference)
            ->orWhere('our_reference', $reference)
            ->first();

        // Never create a payment from a payload we did not initiate — that would
        // let anyone who can reach the webhook invent one.
        if (! $payment) {
            Log::warning('Payment callback for an unknown reference', ['reference' => $reference]);

            return null;
        }

        // Already settled. The second delivery is expected, not a problem.
        if ($payment->isConfirmed()) {
            return $payment;
        }

        $result = $this->gateway->verify($reference);

        if (($result['status'] ?? null) !== 'success') {
            $payment->update([
                'status' => Payment::STATUS_FAILED,
                'raw_payload' => $result['raw'] ?? null,
            ]);

            return $payment;
        }

        // RULE 2. A mismatch is recorded and flagged, never confirmed.
        $expected = (float) $payment->amount;
        $reported = (float) ($result['amount'] ?? 0);

        if (abs($expected - $reported) > 0.001 || ($result['currency'] ?? null) !== $payment->currency) {
            Log::error('Payment amount mismatch — vendor NOT confirmed', [
                'payment_id' => $payment->id,
                'expected' => $expected,
                'reported' => $reported,
                'expected_currency' => $payment->currency,
                'reported_currency' => $result['currency'] ?? null,
            ]);

            $payment->update([
                'status' => Payment::STATUS_FAILED,
                'raw_payload' => $result['raw'] ?? null,
            ]);

            return $payment;
        }

        return $this->settle($payment, $result);
    }

    /**
     * The bank-transfer escape hatch.
     *
     * Without it an admin marks people paid in a spreadsheet and this ledger
     * stops matching reality within one edition.
     */
    public function recordManualPayment(
        VendorApplication $application,
        array $data,
        User $admin,
    ): Payment {
        $application->loadMissing('profile');

        $payment = Payment::create([
            'payable_type' => $application->getMorphClass(),
            'payable_id' => $application->id,
            'user_id' => $application->profile?->user_id,
            'email' => $application->profile?->email,
            'provider' => 'manual',
            'our_reference' => Payment::newReference('koje_man'),
            'provider_reference' => $data['reference'] ?? null,
            'amount' => $data['amount'] ?? $application->effectiveFee(),
            'currency' => $data['currency'] ?? $application->fee_currency ?? 'NGN',
            'status' => Payment::STATUS_SUCCESS,
            'channel' => $data['channel'] ?? 'bank_transfer',
            'paid_at' => $data['paid_at'] ?? now(),
            // An admin who saw the money land IS the verification here.
            'verified_at' => now(),
            'is_manual' => true,
            'recorded_by' => $admin->id,
        ]);

        $this->advanceToPaid($application, $admin, VendorApplicationEvent::ACTOR_ADMIN);

        Mail::to($payment->email)->queue(new VendorPaymentReceived($payment, $application));

        return $payment;
    }

    /**
     * Mark the payment good and move the application on.
     */
    protected function settle(Payment $payment, array $result): Payment
    {
        DB::transaction(function () use ($payment, $result) {
            $payment->update([
                'status' => Payment::STATUS_SUCCESS,
                'channel' => $result['channel'] ?? null,
                'paid_at' => $result['paid_at'] ?? now(),
                // Set only here, after a server-side check. This is what
                // separates a verified payment from a claimed one.
                'verified_at' => now(),
                'raw_payload' => $result['raw'] ?? null,
            ]);
        });

        $application = $payment->payable;

        if ($application instanceof VendorApplication) {
            $this->advanceToPaid($application, null, VendorApplicationEvent::ACTOR_SYSTEM);

            Mail::to($payment->email)->queue(new VendorPaymentReceived($payment, $application));
        }

        return $payment->refresh();
    }

    /**
     * Move an application to paid, tolerating one that is already there.
     *
     * A webhook and a callback racing must not turn the second arrival into a
     * 500 — the state is already correct, so there is nothing to do.
     */
    protected function advanceToPaid(VendorApplication $application, ?User $actor, string $actorType): void
    {
        if ($application->status === VendorApplication::STATUS_PAID
            || $application->status === VendorApplication::STATUS_CONFIRMED) {
            return;
        }

        try {
            $this->machine->transition(
                $application,
                VendorApplication::STATUS_PAID,
                $actor,
                $actorType,
            );
        } catch (ValidationException $e) {
            // The money is real and recorded either way. An application in an
            // unexpected state is an admin problem, not a reason to lose the
            // payment.
            Log::error('Payment succeeded but the application could not be advanced', [
                'application_id' => $application->id,
                'status' => $application->status,
                'error' => $e->getMessage(),
            ]);
        }
    }

    protected function callbackUrl(): string
    {
        return rtrim(config('app.frontend_url'), '/').'/vendor/payments/callback';
    }
}
