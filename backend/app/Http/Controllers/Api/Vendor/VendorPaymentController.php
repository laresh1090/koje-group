<?php

namespace App\Http\Controllers\Api\Vendor;

use App\Http\Controllers\Controller;
use App\Models\Payment;
use App\Models\VendorApplication;
use App\Services\VendorPaymentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Paying a participation fee.
 *
 * The browser never decides that a payment worked: /verify asks the provider
 * again, server-side, and the webhook is the real source of truth. This endpoint
 * exists so the vendor sees an answer immediately rather than waiting on a
 * webhook that may arrive seconds later.
 */
class VendorPaymentController extends Controller
{
    public function __construct(
        protected VendorPaymentService $payments,
    ) {}

    public function start(Request $request, VendorApplication $application): JsonResponse
    {
        $this->authorize('view', $application);

        $result = $this->payments->startPayment($application, $request->user());

        return response()->json([
            'data' => [
                'payment_id' => $result['payment']->id,
                'reference' => $result['payment']->provider_reference,
                'authorization_url' => $result['authorization_url'],
            ],
        ]);
    }

    /**
     * Called by the callback page after the provider redirects back.
     *
     * Takes only a reference: the amount, the status and everything else come
     * from the provider, never from the client.
     */
    public function verify(Request $request): JsonResponse
    {
        $data = $request->validate([
            'reference' => ['required', 'string', 'max:255'],
        ]);

        $payment = $this->payments->completeFromReference($data['reference']);

        if (! $payment) {
            return response()->json(['message' => 'We could not find that payment.'], 404);
        }

        return response()->json([
            'data' => [
                'status' => $payment->status,
                'confirmed' => $payment->isConfirmed(),
                'amount' => $payment->amount,
                'currency' => $payment->currency,
            ],
        ]);
    }

    public function show(Request $request, Payment $payment): JsonResponse
    {
        $application = $payment->payable;

        abort_unless($application instanceof VendorApplication, 404);
        $this->authorize('view', $application);

        return response()->json([
            'data' => [
                'status' => $payment->status,
                'confirmed' => $payment->isConfirmed(),
                'amount' => $payment->amount,
                'currency' => $payment->currency,
                'paid_at' => $payment->paid_at?->toIso8601String(),
                'reference' => $payment->provider_reference ?? $payment->our_reference,
            ],
        ]);
    }
}
