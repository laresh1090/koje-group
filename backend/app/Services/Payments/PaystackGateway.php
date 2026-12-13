<?php

namespace App\Services\Payments;

use App\Models\Payment;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * Paystack.
 *
 * Thin on purpose: it talks HTTP and converts units, and holds no rules about
 * what a payment means. Those live in VendorPaymentService, so switching
 * provider cannot change the business logic.
 *
 * NOT YET IN USE — PlaceholderGateway is bound until real credentials exist.
 * Written now so the switch is a one-line binding change rather than a build.
 * It has been exercised against Http::fake() only; verify against Paystack test
 * mode before trusting it with real money.
 *
 * UNITS: Paystack transacts in KOBO. Conversion happens here and nowhere else —
 * every amount crossing this class's boundary is naira.
 */
class PaystackGateway implements PaymentGateway
{
    protected const BASE = 'https://api.paystack.co';

    public function name(): string
    {
        return 'paystack';
    }

    public function initialize(Payment $payment, string $callbackUrl): array
    {
        $response = $this->client()
            ->post(self::BASE.'/transaction/initialize', [
                'email' => $payment->email,
                // Naira -> kobo, at the boundary. Rounded because a fractional
                // kobo is not a thing and float drift must not reach the API.
                'amount' => (int) round(((float) $payment->amount) * 100),
                'currency' => $payment->currency,
                'reference' => $payment->our_reference,
                'callback_url' => $callbackUrl,
                /*
                 * Stated rather than left to the dashboard default, so a
                 * setting changed there cannot silently remove a route the
                 * donate page promises.
                 *
                 * bank_transfer matters most: Paystack issues a one-time
                 * account number, watches for the money and confirms it
                 * itself. That is the difference between a transfer that
                 * reconciles automatically and one somebody matches against a
                 * bank statement by hand.
                 */
                'channels' => ['card', 'bank_transfer', 'ussd'],
            ]);

        if (! $response->successful() || ! $response->json('status')) {
            throw new RuntimeException(
                'Paystack could not start this payment: '.$response->json('message', 'unknown error')
            );
        }

        return [
            'authorization_url' => $response->json('data.authorization_url'),
            'reference' => $response->json('data.reference'),
        ];
    }

    public function verify(string $reference): array
    {
        $response = $this->client()->get(self::BASE.'/transaction/verify/'.urlencode($reference));

        if (! $response->successful()) {
            throw new RuntimeException('Paystack verification failed for '.$reference);
        }

        $data = $response->json('data', []);

        return [
            'status' => $data['status'] ?? 'failed',
            // Kobo -> naira, back at the same boundary.
            'amount' => ((int) ($data['amount'] ?? 0)) / 100,
            'currency' => $data['currency'] ?? 'NGN',
            'reference' => $data['reference'] ?? $reference,
            'channel' => $data['channel'] ?? null,
            'paid_at' => $data['paid_at'] ?? null,
            'raw' => $data,
        ];
    }

    /**
     * Paystack signs webhook bodies with HMAC-SHA512 using the secret key.
     *
     * hash_equals, never ===: a timing-safe comparison costs nothing here and
     * removes a whole class of attack on the one endpoint that is deliberately
     * unauthenticated.
     */
    public function validateWebhookSignature(string $payload, ?string $signature): bool
    {
        if (blank($signature)) {
            return false;
        }

        $secret = (string) config('services.paystack.secret');

        if (blank($secret)) {
            return false;
        }

        return hash_equals(hash_hmac('sha512', $payload, $secret), $signature);
    }

    protected function client()
    {
        $secret = config('services.paystack.secret');

        if (blank($secret)) {
            throw new RuntimeException('PAYSTACK_SECRET_KEY is not set.');
        }

        return Http::withToken($secret)
            ->acceptJson()
            ->timeout(20)
            ->retry(2, 200);
    }
}
