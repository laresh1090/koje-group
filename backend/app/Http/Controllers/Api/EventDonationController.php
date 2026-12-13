<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\EventDonationResource;
use App\Mail\DonationReceived;
use App\Models\Event;
use App\Models\EventDonation;
use App\Services\DonationAccountResolver;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class EventDonationController extends Controller
{
    /**
     * Record a pledged donation towards a published event.
     *
     * No payment is taken: the donor transfers to one of the displayed accounts
     * and tells us what they sent. The row is therefore a claim, not a receipt —
     * see EventDonation::STATUS_PLEDGED.
     */
    public function store(Request $request, Event $event, DonationAccountResolver $accounts): JsonResponse
    {
        abort_unless($event->is_published, 404);

        if (! $event->donations_enabled) {
            throw ValidationException::withMessages([
                'event' => ['Donations are not enabled for this event.'],
            ]);
        }

        $available = $accounts->forEvent($event);

        if ($available->isEmpty()) {
            throw ValidationException::withMessages([
                'event' => ['No donation account is configured for this event.'],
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

        $donation = $event->donations()->create([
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

        return (new EventDonationResource($donation->load('event', 'account')))
            ->response()
            ->setStatusCode(201);
    }
}
