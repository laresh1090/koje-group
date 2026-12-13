<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Api\Admin\Concerns\PaginatesAdminLists;
use App\Http\Controllers\Controller;
use App\Http\Resources\EventDonationResource;
use App\Models\Event;
use App\Models\EventDonation;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;

class AdminDonationController extends Controller
{
    use PaginatesAdminLists;

    public function index(Request $request): AnonymousResourceCollection
    {
        $donations = EventDonation::query()
            ->with(['event' => fn ($q) => $q->withListingData(), 'account'])
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->string('status')))
            ->latest()
            ->paginate(self::PER_PAGE);

        return EventDonationResource::collection($donations);
    }

    public function forEvent(Event $event): AnonymousResourceCollection
    {
        $donations = $event->donations()
            ->with('account')
            ->latest()
            ->paginate(self::PER_PAGE);

        return EventDonationResource::collection($donations);
    }

    /**
     * Move a donation between pledged / confirmed / void.
     *
     * This is the only way a pledge becomes "confirmed": an admin who has seen
     * the transfer land marks it so. Nothing automated may set that status,
     * because nothing automated can verify the money arrived.
     */
    public function update(Request $request, EventDonation $donation): EventDonationResource
    {
        $data = $request->validate([
            'status' => ['required', Rule::in(EventDonation::STATUSES)],
        ]);

        $donation->update($data);

        return new EventDonationResource($donation->load('event', 'account'));
    }

    public function destroy(EventDonation $donation): JsonResponse
    {
        $donation->delete();

        return response()->json(['message' => 'Donation deleted.']);
    }

    /**
     * Totals for the dashboard, GROUPED BY CURRENCY.
     *
     * Never collapsed into a single figure: NGN and USD pledges cannot be added
     * together, and no FX conversion happens anywhere in this feature. Only
     * confirmed rows are counted as received — pledges are self-reported claims.
     */
    public function summary(): JsonResponse
    {
        $rows = EventDonation::query()
            ->selectRaw('currency, status, COUNT(*) as count, SUM(pledged_amount) as total')
            ->whereNotNull('currency')
            ->groupBy('currency', 'status')
            ->get();

        return response()->json([
            'data' => $rows->map(fn ($row) => [
                'currency' => $row->currency,
                'status' => $row->status,
                'count' => (int) $row->count,
                'total' => (float) $row->total,
            ]),
        ]);
    }
}
