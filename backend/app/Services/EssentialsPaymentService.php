<?php

namespace App\Services;

use App\Models\EssentialsDiscount;
use App\Models\EssentialsOrder;
use App\Models\EssentialsVariant;
use App\Models\Payment;
use App\Services\Payments\PaymentGateway;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

/**
 * Paying for a Koje Essentials order, and deciding when it counts.
 *
 * Same rules as the other payment services:
 *
 * 1. THE CLIENT NEVER DECIDES THAT A PAYMENT SUCCEEDED. Only a server-side
 *    verify (or a signed webhook) marks an order paid.
 * 2. THE AMOUNT MUST MATCH what was initialised, or it is not confirmed.
 *
 * And one of its own: STOCK IS TAKEN ONCE, WHEN PAYMENT IS CONFIRMED, inside
 * one transaction that locks the order row and the variant rows. The verify
 * call from the thank-you page and the webhook can arrive together; whichever
 * locks the order first settles it, the other finds it already paid.
 */
class EssentialsPaymentService
{
    public function __construct(protected PaymentGateway $gateway, protected EssentialsOrderMailer $mailer) {}

    /**
     * @return array{payment: Payment, authorization_url: string}
     */
    public function start(EssentialsOrder $order, string $callbackUrl): array
    {
        $payment = Payment::create([
            'payable_type' => $order->getMorphClass(),
            'payable_id' => $order->id,
            'user_id' => $order->user_id,
            'email' => $order->email,
            'provider' => $this->gateway->name(),
            'our_reference' => Payment::newReference('ke'),
            'amount' => $order->total,
            'currency' => $order->currency,
            'status' => Payment::STATUS_PENDING,
        ]);

        $started = $this->gateway->initialize($payment, $callbackUrl);
        $payment->update(['provider_reference' => $started['reference']]);

        // Locally there is no Paystack to visit: the stand-in gateway "pays"
        // at once, so go straight back to the thank-you page to verify.
        $url = $this->gateway->name() === 'placeholder'
            ? $callbackUrl.(str_contains($callbackUrl, '?') ? '&' : '?').'reference='.urlencode($started['reference'])
            : $started['authorization_url'];

        return ['payment' => $payment, 'authorization_url' => $url];
    }

    /**
     * Ask the provider what really happened, and settle accordingly.
     * Idempotent: an order that is already paid is returned as it is.
     */
    public function completeFromReference(string $reference): ?Payment
    {
        $payment = Payment::where('provider_reference', $reference)
            ->orWhere('our_reference', $reference)
            ->first();

        if (! $payment || $payment->payable_type !== (new EssentialsOrder)->getMorphClass()) {
            Log::warning('Essentials payment callback for an unknown reference', ['reference' => $reference]);

            return null;
        }

        if ($payment->isConfirmed()) {
            return $payment;
        }

        $result = $this->gateway->verify((string) $payment->provider_reference);

        if (($result['status'] ?? null) !== 'success') {
            // Still pending at the provider (e.g. a bank transfer not yet in)
            // stays pending; anything else failed.
            $status = in_array($result['status'] ?? null, ['abandoned', 'ongoing', 'pending', 'processing', 'queued'], true)
                ? Payment::STATUS_PENDING
                : Payment::STATUS_FAILED;
            $payment->update(['status' => $status, 'raw_payload' => $result['raw'] ?? null]);

            return $payment;
        }

        $expected = (float) $payment->amount;
        $reported = (float) ($result['amount'] ?? 0);

        if (abs($expected - $reported) > 0.001 || ($result['currency'] ?? null) !== $payment->currency) {
            Log::error('Essentials order amount mismatch — NOT confirmed', [
                'payment_id' => $payment->id,
                'expected' => $expected,
                'reported' => $reported,
            ]);
            $payment->update(['status' => Payment::STATUS_FAILED, 'raw_payload' => $result['raw'] ?? null]);

            return $payment;
        }

        return DB::transaction(function () use ($payment, $result) {
            $payment = Payment::whereKey($payment->id)->lockForUpdate()->first();
            $order = EssentialsOrder::whereKey($payment->payable_id)->lockForUpdate()->first();

            if ($payment->isConfirmed() || ! $order) {
                return $payment;
            }

            $payment->update([
                'status' => Payment::STATUS_SUCCESS,
                'channel' => $result['channel'] ?? null,
                'paid_at' => $result['paid_at'] ?? now(),
                'verified_at' => now(),
                'raw_payload' => $result['raw'] ?? null,
            ]);

            if (! $order->isPaid()) {
                $this->settle($order);
            }

            return $payment;
        });
    }

    /**
     * Mark paid and take the stock. Runs inside the caller's transaction with
     * the order row locked.
     */
    protected function settle(EssentialsOrder $order): void
    {
        $problems = [];

        if ($order->status === EssentialsOrder::STATUS_CANCELLED) {
            $problems[] = 'Paid after it was cancelled as unpaid. Check stock and confirm with the customer.';
        }

        $order->load('items');
        $variants = EssentialsVariant::whereIn('id', $order->items->pluck('essentials_variant_id')->filter())
            ->lockForUpdate()
            ->get()
            ->keyBy('id');

        foreach ($order->items as $item) {
            $variant = $variants->get($item->essentials_variant_id);
            $have = $variant?->stock ?? 0;
            $take = min($have, $item->qty);

            if ($variant && $take > 0) {
                // decrement() also lowers the in-memory count, so a second line
                // for the same variant sees what is really left.
                $variant->decrement('stock', $take);
            }
            $item->update(['qty_taken' => $take]);

            if ($take < $item->qty) {
                $short = $item->qty - $take;
                $problems[] = "{$item->name} ({$item->size}".($item->color ? ", {$item->color}" : '')."): {$short} short. Swap it or refund.";
            }
        }

        if ($note = $this->redeem($order)) {
            $problems[] = $note;
        }

        $from = $order->status;
        $order->update([
            'status' => EssentialsOrder::STATUS_PAID,
            'paid_at' => now(),
            'cancelled_at' => null,
            'needs_attention' => $problems !== [],
            'attention_note' => $problems ? implode("\n", $problems) : null,
        ]);
        $order->logStatus($from, EssentialsOrder::STATUS_PAID, $problems ? implode(' ', $problems) : 'Payment confirmed.');

        // Receipt to the customer, "new order" to staff. Queued after commit.
        $this->mailer->forStatus($order, EssentialsOrder::STATUS_PAID);
    }

    /**
     * Count the code as used, now that the order is paid. The customer paid
     * the discounted price, so it is honoured even if the code ran out in the
     * meantime; staff are told instead. Returns a note for staff, or null.
     */
    protected function redeem(EssentialsOrder $order): ?string
    {
        if (! $order->essentials_discount_id || (float) $order->discount <= 0) {
            return null;
        }

        $discount = EssentialsDiscount::whereKey($order->essentials_discount_id)->lockForUpdate()->first();
        if (! $discount) {
            return null;
        }

        $over = $discount->max_uses !== null && $discount->uses >= $discount->max_uses;
        $mine = $discount->redemptions()->where('email', $order->email)->count();
        $overForEmail = $discount->max_uses_per_email !== null && $mine >= $discount->max_uses_per_email;

        $discount->increment('uses');
        $discount->redemptions()->create([
            'essentials_order_id' => $order->id,
            'email' => $order->email,
            'amount' => $order->discount,
        ]);

        return match (true) {
            $over => "Code {$discount->code} was used past its limit of {$discount->max_uses} (two orders paid at once). Discount honoured.",
            $overForEmail => "Code {$discount->code} was used more than allowed by this email. Discount honoured.",
            default => null,
        };
    }
}
