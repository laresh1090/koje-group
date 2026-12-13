<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\EssentialsOrder;
use App\Models\EventDonation;
use App\Models\Payment;
use App\Models\PopupVendor;
use App\Services\DonationPaymentService;
use App\Services\EssentialsPaymentService;
use App\Services\Payments\PaymentGateway;
use App\Services\PopupVendorPaymentService;
use App\Services\VendorPaymentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

/**
 * The provider's own notification that money moved.
 *
 * This is the SOURCE OF TRUTH for payment status — the browser callback only
 * asks us to check early. It is also the only deliberately unauthenticated write
 * endpoint in the app, so two things carry all the weight:
 *
 *   1. The signature is verified before anything is read from the body.
 *   2. Nothing is ever CREATED from a webhook. An unknown reference is logged
 *      and ignored, because creating rows from an unauthenticated payload is how
 *      an endpoint like this becomes an injection surface.
 *
 * Always answers 200 once the signature checks out, even for a payload we chose
 * to ignore: providers retry non-2xx responses, and retrying something we have
 * deliberately skipped achieves nothing but noise.
 */
class PaymentWebhookController extends Controller
{
    public function __invoke(
        Request $request,
        PaymentGateway $gateway,
        VendorPaymentService $vendorPayments,
        DonationPaymentService $donationPayments,
        PopupVendorPaymentService $popupVendorPayments,
        EssentialsPaymentService $essentialsPayments,
    ): JsonResponse {
        $raw = $request->getContent();

        // Paystack sends x-paystack-signature. Read generically so a provider
        // switch does not need this controller rewritten.
        $signature = $request->header('x-paystack-signature')
            ?? $request->header('x-webhook-signature');

        if (! $gateway->validateWebhookSignature($raw, $signature)) {
            Log::warning('Rejected a payment webhook with an invalid signature', [
                'ip' => $request->ip(),
            ]);

            return response()->json(['message' => 'Invalid signature.'], 401);
        }

        $reference = $request->input('data.reference') ?? $request->input('reference');

        if (blank($reference)) {
            return response()->json(['message' => 'Ignored.']);
        }

        // Which service settles this depends on what was paid for. Routed on
        // the stored payment rather than on anything in the payload: the
        // signature proves the payload came from the provider, not that its
        // contents describe a payment of ours.
        //
        // Idempotent by construction: completeFromReference returns early when
        // the payment is already confirmed, so a redelivery is a no-op rather
        // than a second settlement.
        $payment = Payment::where('provider_reference', $reference)
            ->orWhere('our_reference', $reference)
            ->first();

        if (! $payment) {
            Log::warning('Payment webhook for an unknown reference', ['reference' => $reference]);

            return response()->json(['message' => 'Ignored.']);
        }

        if ($payment->payable_type === (new EventDonation)->getMorphClass()) {
            $donationPayments->completeFromReference((string) $reference);
        } elseif ($payment->payable_type === (new EssentialsOrder)->getMorphClass()) {
            $essentialsPayments->completeFromReference((string) $reference);
        } elseif ($payment->payable_type === (new PopupVendor)->getMorphClass()) {
            $popupVendorPayments->completeFromReference((string) $reference);
        } else {
            $vendorPayments->completeFromReference((string) $reference);
        }

        return response()->json(['message' => 'Handled.']);
    }
}
