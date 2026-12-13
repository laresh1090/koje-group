<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Models\Payment;
use App\Models\PopupVendor;
use App\Services\PopupVendorPaymentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/**
 * The per-event vendor payment page for pop-up markets.
 *
 * A payer gives their brand name and email. Only a pair that matches a vendor
 * the team has CURRENTLY selected for this event is sent on to the gateway,
 * for the fee set on that vendor. The list is read fresh on every attempt, so
 * adding or removing a vendor in the admin takes effect immediately.
 *
 * The service is resolved inside the methods, not injected, for the reason
 * DonationPaymentController gives: constructing the gateway early would let
 * PlaceholderGateway's production guard 500 before we can answer politely.
 */
class PopupVendorPaymentController extends Controller
{
    public function start(Request $request, Event $event): JsonResponse
    {
        abort_unless($event->is_published && $event->isPopup(), 404);

        $data = $request->validate([
            'brand_name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255'],
        ]);

        $vendor = PopupVendor::findSelected($event, $data['brand_name'], $data['email']);

        if (! $vendor) {
            throw ValidationException::withMessages([
                'brand_name' => ['You are not among the selected vendors for this event. Check that your brand name and email match the ones you registered with.'],
            ]);
        }

        if ($vendor->isPaid()) {
            return response()->json(['data' => [
                'status' => 'already_paid',
                'brand_name' => $vendor->brand_name,
            ]]);
        }

        if (! $vendor->feeRequired()) {
            return response()->json(['data' => [
                'status' => 'free',
                'brand_name' => $vendor->brand_name,
            ]]);
        }

        if (blank(config('services.paystack.secret'))) {
            throw ValidationException::withMessages([
                'payment' => ['Online payment is not available at the moment. Please contact us to arrange your vendor fee.'],
            ]);
        }

        $started = app(PopupVendorPaymentService::class)->start(
            $event,
            $vendor,
            rtrim((string) config('app.frontend_url'), '/').'/events/'.$event->slug.'/vendor-payment',
        );

        return response()->json(['data' => [
            'status' => 'redirect',
            'authorization_url' => $started['authorization_url'],
            'reference' => $started['payment']->our_reference,
        ]], 201);
    }

    /**
     * What happened to a payment, for the page the vendor lands back on. The
     * answer comes from the provider, never from the browser.
     */
    public function verify(Request $request, Event $event): JsonResponse
    {
        $data = $request->validate([
            'reference' => ['required', 'string', 'max:100'],
        ]);

        if (blank(config('services.paystack.secret'))) {
            return response()->json(['message' => 'We could not find that payment.'], 404);
        }

        $payment = app(PopupVendorPaymentService::class)->completeFromReference($data['reference']);
        $vendor = $payment?->payable;

        // A reference from another event's payment page is not this page's to report.
        if (! $payment || ! $vendor instanceof PopupVendor || $vendor->event_id !== $event->id) {
            return response()->json(['message' => 'We could not find that payment.'], 404);
        }

        return response()->json(['data' => [
            'status' => $payment->status,
            'paid' => $payment->status === Payment::STATUS_SUCCESS,
            'amount' => (float) $payment->amount,
            'currency' => $payment->currency,
            'brand_name' => $vendor->brand_name,
        ]]);
    }
}
