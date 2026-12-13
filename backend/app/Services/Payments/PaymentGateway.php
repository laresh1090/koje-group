<?php

namespace App\Services\Payments;

use App\Models\Payment;

/**
 * What the rest of the app needs from a payment provider.
 *
 * Three methods, no business logic. Swapping Paystack for Flutterwave — or the
 * placeholder for either — is one class implementing this, bound in a service
 * provider. Nothing above this interface changes.
 *
 * Amounts crossing this boundary are ALWAYS in major units (naira). Providers
 * that transact in minor units (Paystack uses kobo) convert inside their own
 * implementation and never leak that unit outward.
 */
interface PaymentGateway
{
    /**
     * Start a payment and return where to send the payer.
     *
     * @return array{authorization_url: string, reference: string}
     */
    public function initialize(Payment $payment, string $callbackUrl): array;

    /**
     * Ask the provider what really happened. This is the ONLY source of truth
     * about success — never the browser callback.
     *
     * @return array{
     *     status: string,
     *     amount: float,
     *     currency: string,
     *     reference: string,
     *     channel: string|null,
     *     paid_at: string|null,
     *     raw: array<string, mixed>
     * }
     */
    public function verify(string $reference): array;

    /**
     * Whether a webhook body genuinely came from the provider.
     */
    public function validateWebhookSignature(string $payload, ?string $signature): bool;

    /** Identifier stored on payments.provider. */
    public function name(): string;
}
