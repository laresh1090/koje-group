<?php

namespace App\Services;

use App\Models\Event;
use App\Models\Payment;
use App\Models\PopupVendor;
use App\Services\Payments\PaymentGateway;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

/**
 * Taking a pop-up market vendor fee, and deciding when it counts.
 *
 * The same two rules as DonationPaymentService:
 *
 * 1. THE CLIENT NEVER DECIDES THAT A PAYMENT SUCCEEDED. Only a server-side
 *    verify (or a signed webhook) marks a vendor paid.
 * 2. THE AMOUNT MUST MATCH what was initialised, or it is not confirmed.
 *
 * Who is ALLOWED to pay is decided before this is called — see
 * PopupVendorPaymentController, which checks the selected-vendor list.
 */
class PopupVendorPaymentService
{
    public function __construct(protected PaymentGateway $gateway) {}

    /**
     * @return array{payment: Payment, authorization_url: string}
     */
    public function start(Event $event, PopupVendor $vendor, string $callbackUrl): array
    {
        return DB::transaction(function () use ($vendor, $callbackUrl) {
            $payment = Payment::create([
                'payable_type' => $vendor->getMorphClass(),
                'payable_id' => $vendor->id,
                'email' => $vendor->email,
                'provider' => $this->gateway->name(),
                'our_reference' => 'pop_'.$vendor->id.'_'.bin2hex(random_bytes(6)),
                // The fee as it stands NOW, so an admin editing it later
                // never re-prices a checkout already in progress.
                'amount' => $vendor->amountDue(),
                'currency' => 'NGN',
                'status' => Payment::STATUS_PENDING,
            ]);

            $started = $this->gateway->initialize($payment, $callbackUrl);

            $payment->update(['provider_reference' => $started['reference']]);

            return [
                'payment' => $payment,
                'authorization_url' => $started['authorization_url'],
            ];
        });
    }

    /**
     * Ask the provider what really happened, and settle accordingly.
     * Idempotent: an already-confirmed payment returns early.
     */
    public function completeFromReference(string $reference): ?Payment
    {
        $payment = Payment::where('provider_reference', $reference)
            ->orWhere('our_reference', $reference)
            ->first();

        if (! $payment || $payment->payable_type !== (new PopupVendor)->getMorphClass()) {
            Log::warning('Pop-up vendor callback for an unknown reference', ['reference' => $reference]);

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

        $expected = (float) $payment->amount;
        $reported = (float) ($result['amount'] ?? 0);

        if (abs($expected - $reported) > 0.001 || ($result['currency'] ?? null) !== $payment->currency) {
            Log::error('Pop-up vendor fee amount mismatch — NOT confirmed', [
                'payment_id' => $payment->id,
                'expected' => $expected,
                'reported' => $reported,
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

            $vendor = $payment->payable;

            if ($vendor instanceof PopupVendor && ! $vendor->isPaid()) {
                $vendor->update([
                    'paid_at' => now(),
                    'amount_paid' => $payment->amount,
                ]);
            }

            return $payment;
        });
    }
}
