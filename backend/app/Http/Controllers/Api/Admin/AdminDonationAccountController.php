<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\DonationAccountResource;
use App\Models\DonationAccount;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;

/**
 * CRUD for the receiving accounts shown to donors.
 *
 * Accounts are managed here rather than in config so the team can add a bank
 * account, or a second currency, without a deploy.
 */
class AdminDonationAccountController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $accounts = DonationAccount::query()
            ->when($request->filled('event_id'), fn ($q) => $q->where('event_id', $request->integer('event_id')))
            ->ordered()
            ->get();

        return DonationAccountResource::collection($accounts);
    }

    public function store(Request $request): JsonResponse
    {
        $account = DonationAccount::create($this->validated($request));

        return (new DonationAccountResource($account))
            ->response()
            ->setStatusCode(201);
    }

    public function update(Request $request, DonationAccount $donationAccount): DonationAccountResource
    {
        $donationAccount->update($this->validated($request));

        return new DonationAccountResource($donationAccount);
    }

    /**
     * Deleting nulls donation_account_id on any donation that referenced this
     * account (see the migration) rather than removing the donation itself, so
     * supporter history survives retiring an account.
     */
    public function destroy(DonationAccount $donationAccount): JsonResponse
    {
        $donationAccount->delete();

        return response()->json(['message' => 'Donation account deleted.']);
    }

    /**
     * @return array<string, mixed>
     */
    private function validated(Request $request): array
    {
        return $request->validate([
            'event_id' => ['nullable', 'exists:events,id'],
            'currency' => ['required', Rule::in(DonationAccount::CURRENCIES)],
            'bank_name' => ['required', 'string', 'max:255'],
            'account_name' => ['required', 'string', 'max:255'],
            'account_number' => ['required', 'string', 'max:64'],
            'extra_details' => ['nullable', 'string', 'max:2000'],
            'instructions' => ['nullable', 'string', 'max:2000'],
            'is_active' => ['boolean'],
            'sort_order' => ['integer', 'min:0', 'max:65535'],
        ]);
    }
}
