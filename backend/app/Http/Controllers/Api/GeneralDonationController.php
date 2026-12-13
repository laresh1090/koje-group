<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\DonationAccountResource;
use App\Http\Resources\EventDonationResource;
use App\Mail\DonationReceived;
use App\Models\EventDonation;
use App\Services\DonationAccountResolver;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Giving to Koje Group itself, rather than to one edition.
 *
 * Deliberately mirrors EventDonationController: the same self-reported pledge,
 * the same accounts, the same confirmation mail. The only difference is that
 * the row carries no event, which is what `/donate` means. Every per-event
 * report keeps working because it filters on event_id, and these rows have none.
 */
class GeneralDonationController extends Controller
{
    /**
     * The accounts a general gift can be sent to, for the donate page to show.
     */
    public function accounts(DonationAccountResolver $accounts): AnonymousResourceCollection
    {
        return DonationAccountResource::collection($accounts->general())
            ->additional([
                'meta' => [
                    // Whether the donate page can offer to take the payment
                    // itself. The page cannot infer this: paying by card needs
                    // no bank account, so an empty account list says nothing
                    // about the gateway. Mirrors the binding in
                    // AppServiceProvider -- a secret key is the whole switch.
                    'gateway_enabled' => filled(config('services.paystack.secret')),
                    'gateway_currency' => 'NGN',
                ],
            ]);
    }

    /**
     * Record a pledged donation to Koje Group.
     *
     * No payment is taken: the donor transfers to one of the displayed accounts
     * and tells us what they sent. The row is a claim, not a receipt — an admin
     * moves it to `confirmed` once the money is seen.
     */
    public function store(Request $request, DonationAccountResolver $accounts): JsonResponse
    {
        $available = $accounts->general();

        if ($available->isEmpty()) {
            throw ValidationException::withMessages([
                'donation_account_id' => ['No donation account is configured yet.'],
            ]);
        }

        $user = $request->user();

        $data = $request->validate([
            'name' => [Rule::requiredIf(! $user), 'string', 'max:255'],
            'email' => [Rule::requiredIf(! $user), 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:50'],
            'pledged_amount' => ['nullable', 'numeric', 'min:0', 'max:99999999.99'],
            // Required alongside an amount: with both NGN and USD in play, a bare
            // number is meaningless and could not be reported on correctly.
            'currency' => [
                Rule::requiredIf(fn () => $request->filled('pledged_amount')),
                'nullable',
                Rule::in($available->pluck('currency')->unique()->all()),
            ],
            'donation_account_id' => [
                'nullable',
                Rule::in($available->pluck('id')->all()),
            ],
            'reference' => ['nullable', 'string', 'max:255'],
            'message' => ['nullable', 'string', 'max:2000'],
        ]);

        $donation = EventDonation::create([
            // No event: this is the whole point of the endpoint.
            'event_id' => null,
            'user_id' => $user?->id,
            'name' => $data['name'] ?? $user?->name,
            'email' => $data['email'] ?? $user?->email,
            'phone' => $data['phone'] ?? null,
            'pledged_amount' => $data['pledged_amount'] ?? null,
            'currency' => $data['currency'] ?? null,
            'donation_account_id' => $data['donation_account_id'] ?? null,
            'reference' => $data['reference'] ?? null,
            'message' => $data['message'] ?? null,
            'status' => EventDonation::STATUS_PLEDGED,
        ]);

        Mail::to($donation->email)->queue(new DonationReceived($donation));

        return (new EventDonationResource($donation->load('account')))
            ->response()
            ->setStatusCode(201);
    }
}
