<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\EventDonationResource;
use App\Models\Event;
use App\Models\Payment;
use App\Services\DonationPaymentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Paying a donation by card or bank transfer, through the gateway.
 *
 * The counterpart to GeneralDonationController and EventDonationController,
 * which record self-reported transfers. Those stay: a donor who would rather
 * move money themselves still can, and USD gifts may have to. This is for the
 * donor who wants to give and be done.
 *
 * `verify` exists only so the page the donor lands back on can show a result
 * without waiting for the webhook. It is not what makes a donation count —
 * see DonationPaymentService, rule 1.
 */
class DonationPaymentController extends Controller
{
    /**
     * Start a payment and hand back the gateway's checkout URL.
     */
    /*
     * DonationPaymentService is resolved inside these methods rather than
     * injected into the signature. Injecting it constructs the gateway BEFORE
     * any code here runs, so PlaceholderGateway's production guard throws a 500
     * before the check below can answer politely. Resolve after the guard.
     */
    public function start(Request $request): JsonResponse
    {
        /* No provider configured means no card payments. Answered here rather
           than letting PlaceholderGateway's production guard throw: that guard
           is right to refuse, but a donor should be told to transfer instead,
           not shown a 500. `gateway_enabled` on the accounts endpoint keeps the
           button hidden in the first place — this covers a direct POST and the
           window between keys being removed and a page being reloaded. */
        if (blank(config('services.paystack.secret'))) {
            throw ValidationException::withMessages([
                'payment' => ['Card payments are not available at the moment. Please use a bank transfer.'],
            ]);
        }

        $user = $request->user();

        $data = $request->validate([
            'name' => [Rule::requiredIf(! $user), 'string', 'max:255'],
            'email' => [Rule::requiredIf(! $user), 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:50'],
            'amount' => ['required', 'numeric', 'min:100', 'max:99999999.99'],
            // NGN only: the gateway account settles in naira, and offering a
            // currency it cannot take would fail after the donor had committed.
            'currency' => ['required', 'string', Rule::in(['NGN'])],
            'message' => ['nullable', 'string', 'max:2000'],
            // Which edition the gift is for. Absent means Koje Group generally.
            'event_slug' => ['nullable', 'string', 'exists:events,slug'],
        ]);

        $event = null;

        if (filled($data['event_slug'] ?? null)) {
            $event = Event::where('slug', $data['event_slug'])->firstOrFail();

            // Same guards the pledge endpoint applies, for the same reasons: an
            // unpublished event has no public page, and one with donations off
            // is not accepting gifts.
            if (! $event->is_published || ! $event->donations_enabled) {
                throw ValidationException::withMessages([
                    'event_slug' => ['This event is not accepting donations.'],
                ]);
            }
        }

        $started = app(DonationPaymentService::class)->start(
            [
                'name' => $data['name'] ?? null,
                'email' => $data['email'] ?? null,
                'phone' => $data['phone'] ?? null,
                'pledged_amount' => $data['amount'],
                'currency' => $data['currency'],
                'message' => $data['message'] ?? null,
                'event_id' => $event?->id,
            ],
            rtrim((string) config('app.frontend_url'), '/').'/donate/callback',
            $user,
        );

        return response()->json([
            'data' => [
                'authorization_url' => $started['authorization_url'],
                'reference' => $started['payment']->our_reference,
            ],
        ], 201);
    }

    /**
     * Ask the provider what happened, for the page the donor returns to.
     *
     * Safe to call from the browser precisely because it does not trust the
     * browser: the reference names a payment, and the answer comes from the
     * provider. Nothing here can be forged into a confirmation.
     */
    public function verify(Request $request): JsonResponse
    {
        $data = $request->validate([
            'reference' => ['required', 'string', 'max:100'],
        ]);

        if (blank(config('services.paystack.secret'))) {
            return response()->json(['message' => 'We could not find that payment.'], 404);
        }

        $payment = app(DonationPaymentService::class)->completeFromReference($data['reference']);

        if (! $payment) {
            return response()->json(['message' => 'We could not find that payment.'], 404);
        }

        return response()->json([
            'data' => [
                'status' => $payment->status,
                'paid' => $payment->status === Payment::STATUS_SUCCESS,
                'amount' => (float) $payment->amount,
                'currency' => $payment->currency,
                'donation' => $payment->payable
                    ? new EventDonationResource($payment->payable)
                    : null,
            ],
        ]);
    }
}
