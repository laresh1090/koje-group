<?php

namespace App\Services\Payments;

use App\Models\Payment;
use RuntimeException;

/**
 * A stand-in gateway, used until real Paystack credentials exist.
 *
 * It behaves like a provider that always succeeds for the exact amount asked,
 * so the whole payment flow — init, redirect, verify, webhook, receipt, state
 * transition — can be built and tested end to end before any keys arrive.
 *
 * SAFETY: this refuses to run in production. A placeholder that confirms
 * payments nobody made is the single most dangerous thing in this codebase if
 * it ever escapes a development environment, so the guard is in the constructor
 * rather than left to configuration discipline.
 *
 * Swapping in the real thing is one class implementing PaymentGateway and one
 * line in PaymentServiceProvider. Nothing else changes — which is the whole
 * reason the interface exists.
 */
class PlaceholderGateway implements PaymentGateway
{
    public function __construct()
    {
        if (app()->isProduction()) {
            throw new RuntimeException(
                'PlaceholderGateway must never run in production. Configure a real payment provider.'
            );
        }
    }

    public function name(): string
    {
        return 'placeholder';
    }

    /**
     * Sends the payer to a local page that stands in for the provider's
     * checkout, carrying the reference so the callback can complete the flow.
     */
    public function initialize(Payment $payment, string $callbackUrl): array
    {
        $reference = 'plc_'.$payment->our_reference;

        $url = rtrim(config('app.frontend_url'), '/')
            .'/vendor/payments/sandbox'
            .'?reference='.urlencode($reference)
            .'&amount='.urlencode((string) $payment->amount)
            .'&callback='.urlencode($callbackUrl);

        return [
            'authorization_url' => $url,
            'reference' => $reference,
        ];
    }

    /**
     * Always reports success for the amount recorded on the payment.
     *
     * The amount is read back from our own row rather than invented, so the
     * amount-match check in VendorPaymentService is exercised for real: when the
     * real gateway arrives and reports a different figure, that check is already
     * proven to work.
     */
    public function verify(string $reference): array
    {
        $payment = Payment::where('provider_reference', $reference)->first();

        return [
            'status' => 'success',
            'amount' => (float) ($payment?->amount ?? 0),
            'currency' => $payment?->currency ?? 'NGN',
            'reference' => $reference,
            'channel' => 'placeholder',
            'paid_at' => now()->toIso8601String(),
            'raw' => [
                'placeholder' => true,
                'note' => 'Simulated verification — no money moved.',
            ],
        ];
    }

    /**
     * Accepts anything: there is no shared secret to sign with yet.
     *
     * The real implementation compares an HMAC with hash_equals. Leaving this
     * permissive is safe only because the constructor bars production.
     */
    public function validateWebhookSignature(string $payload, ?string $signature): bool
    {
        return true;
    }
}
