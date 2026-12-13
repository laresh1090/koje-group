<?php

namespace App\Services;

use App\Models\EventDonation;
use App\Models\Payment;
use App\Models\User;
use App\Services\Payments\PaymentGateway;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;

/**
 * Taking a donation by card or bank transfer, and deciding when it counts.
 *
 * The same two rules as VendorPaymentService, for the same reasons:
 *
 * 1. THE CLIENT NEVER DECIDES THAT A PAYMENT SUCCEEDED. The browser callback is
 *    a hint that triggers verification, nothing more. A donation becomes
 *    CONFIRMED only after a server-side verify, or a webhook whose signature we
 *    checked. Trusting the redirect would let anyone mark a donation paid by
 *    visiting a URL.
 *
 * 2. THE AMOUNT MUST MATCH. A gateway-reported amount differing from what was
 *    initialised is recorded and flagged, never confirmed.
 *
 * Donations differ from vendor fees in one way that matters: there is no
 * invoice, so the donor names the amount. That makes rule 2 a check against
 * what we initialised rather than against a fee owed — the guard is still
 * worth having, because it catches a tampered or partially-completed payment.
 *
 * Gift Aid, receipts and thank-yous are deliberately not here. This class does
 * one thing: it decides whether money arrived.
 */
class DonationPaymentService
{
    public function __construct(protected PaymentGateway $gateway) {}

    /**
     * Begin a donation payment and return where to send the donor.
     *
     * The EventDonation row is created up front and left PLEDGED, so an
     * abandoned checkout leaves a pledge rather than nothing — the same state a
     * self-reported transfer produces, which is what the admin already knows
     * how to read. Only a verified payment moves it to CONFIRMED.
     *
     * @param  array<string, mixed>  $data
     * @return array{donation: EventDonation, payment: Payment, authorization_url: string}
     *
     * @throws ValidationException
     */
    public function start(array $data, string $callbackUrl, ?User $actor = null): array
    {
        $amount = (float) ($data['pledged_amount'] ?? 0);

        if ($amount <= 0) {
            throw ValidationException::withMessages([
                'pledged_amount' => ['Enter the amount you would like to give.'],
            ]);
        }

        $email = $data['email'] ?? $actor?->email;

        if (blank($email)) {
            throw ValidationException::withMessages([
                'email' => ['An email address is needed to take a payment.'],
            ]);
        }

        return DB::transaction(function () use ($data, $amount, $email, $actor, $callbackUrl) {
            $donation = EventDonation::create([
                'event_id' => $data['event_id'] ?? null,
                'user_id' => $actor?->id,
                'name' => $data['name'] ?? $actor?->name,
                'email' => $email,
                'phone' => $data['phone'] ?? null,
                'pledged_amount' => $amount,
                'currency' => $data['currency'],
                'message' => $data['message'] ?? null,
                'status' => EventDonation::STATUS_PLEDGED,
            ]);

            $payment = Payment::create([
                'payable_type' => $donation->getMorphClass(),
                'payable_id' => $donation->id,
                'user_id' => $actor?->id,
                'email' => $email,
                'provider' => $this->gateway->name(),
                'our_reference' => 'don_'.$donation->id.'_'.bin2hex(random_bytes(6)),
                'amount' => $amount,
                'currency' => $data['currency'],
                'status' => Payment::STATUS_PENDING,
            ]);

            $started = $this->gateway->initialize($payment, $callbackUrl);

            $payment->update(['provider_reference' => $started['reference']]);

            return [
                'donation' => $donation,
                'payment' => $payment,
                'authorization_url' => $started['authorization_url'],
            ];
        });
    }

    /**
     * Ask the provider what really happened, and settle accordingly.
     *
     * Idempotent: a payment already confirmed returns early, so a webhook
     * redelivery is a no-op rather than a second settlement.
     */
    public function completeFromReference(string $reference): ?Payment
    {
        $payment = Payment::where('provider_reference', $reference)
            ->orWhere('our_reference', $reference)
            ->first();

        // Never create a payment from a payload we did not initiate.
        if (! $payment) {
            Log::warning('Donation callback for an unknown reference', ['reference' => $reference]);

            return null;
        }

        if ($payment->status === Payment::STATUS_SUCCESS) {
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
            Log::error('Donation amount mismatch — NOT confirmed', [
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

        return DB::transaction(function () use ($payment, $result) {
            $payment->update([
                'status' => Payment::STATUS_SUCCESS,
                'channel' => $result['channel'] ?? null,
                'paid_at' => $result['paid_at'] ?? now(),
                'verified_at' => now(),
                'raw_payload' => $result['raw'] ?? null,
            ]);

            $donation = $payment->payable;

            // Only a donation this payment actually belongs to. A payment whose
            // payable is a vendor application is not ours to settle.
            if ($donation instanceof EventDonation) {
                $donation->update([
                    'status' => EventDonation::STATUS_CONFIRMED,
                    'reference' => $payment->provider_reference,
                ]);
            }

            return $payment;
        });
    }
}
