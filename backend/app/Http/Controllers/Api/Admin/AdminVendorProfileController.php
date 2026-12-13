<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Api\Admin\Concerns\PaginatesAdminLists;
use App\Http\Controllers\Controller;
use App\Http\Resources\AdminVendorProfileResource;
use App\Models\VendorApplication;
use App\Models\VendorProfile;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;

/**
 * The vendor database: every business that has ever applied, and what happened.
 *
 * This is the institutional memory the whole platform exists to build — after
 * six editions it answers "have we worked with them, and how did it go" without
 * anyone searching WhatsApp.
 */
class AdminVendorProfileController extends Controller
{
    use PaginatesAdminLists;

    public function index(Request $request): AnonymousResourceCollection
    {
        $query = VendorProfile::query()
            ->withCount('applications')
            ->latest();

        if ($category = $request->query('category')) {
            $query->where('category', $category);
        }

        if ($request->filled('is_preferred')) {
            $query->where('is_preferred', $request->boolean('is_preferred'));
        }

        // Businesses that have actually traded with us at least once.
        if ($request->boolean('returning')) {
            $query->whereHas('applications', fn ($q) => $q
                ->where('status', VendorApplication::STATUS_CONFIRMED));
        }

        if ($search = trim((string) $request->query('search'))) {
            $query->where(function ($q) use ($search) {
                $q->where('business_name', 'like', "%{$search}%")
                    ->orWhere('contact_name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%");
            });
        }

        return AdminVendorProfileResource::collection($query->paginate(self::PER_PAGE));
    }

    /**
     * One business with its whole history across every edition.
     */
    public function show(VendorProfile $profile): AdminVendorProfileResource
    {
        return new AdminVendorProfileResource($profile->load([
            'photos',
            'applications.event',
            'applications.assignedStallType',
        ]));
    }

    /**
     * Only the admin-owned fields. Business details belong to the vendor and are
     * edited from their side — an admin quietly rewriting someone's own business
     * description is not a power this needs.
     */
    public function update(Request $request, VendorProfile $profile): AdminVendorProfileResource
    {
        $data = $request->validate([
            'internal_notes' => ['nullable', 'string', 'max:5000'],
            'is_preferred' => ['nullable', 'boolean'],
            'is_public' => ['nullable', 'boolean'],
        ]);

        $profile->update($data);

        return new AdminVendorProfileResource($profile->load('photos'));
    }

    /**
     * The numbers behind a sponsorship conversation.
     *
     * How many businesses have traded with us, how many come back, what they
     * make. Every figure here is a query over data Phase 1 already stored — the
     * point of storing it properly was never a dashboard, it was being able to
     * answer this at all.
     *
     * Grouped queries throughout, for the reason given in
     * AdminEventOverviewController.
     */
    public function stats(): JsonResponse
    {
        $confirmed = VendorApplication::query()
            ->where('status', VendorApplication::STATUS_CONFIRMED)
            ->select('vendor_profile_id', DB::raw('COUNT(*) as editions'))
            ->groupBy('vendor_profile_id')
            ->pluck('editions', 'vendor_profile_id');

        $traded = $confirmed->count();

        return response()->json([
            'data' => [
                'total_businesses' => (int) VendorProfile::count(),
                // Applied at least once versus actually traded: the gap is the
                // honest picture of how selective the market is.
                'businesses_traded' => $traded,
                'returning_businesses' => $confirmed->filter(fn ($n) => $n > 1)->count(),
                'returning_rate' => $traded > 0
                    ? round($confirmed->filter(fn ($n) => $n > 1)->count() / $traded * 100)
                    : null,
                'total_applications' => (int) VendorApplication::count(),
                'by_category' => VendorProfile::query()
                    ->select('category', DB::raw('COUNT(*) as total'))
                    ->groupBy('category')
                    ->pluck('total', 'category'),
                'editions_per_vendor' => $confirmed->countBy()->sortKeys(),
            ],
        ]);
    }

    /**
     * Participation history, aggregated.
     *
     * Money is grouped by currency and never summed across — the rule the
     * donations controller already follows and the donations migration states
     * outright.
     */
    public function history(VendorProfile $profile): JsonResponse
    {
        $applications = $profile->applications()->with('event')->get();

        $confirmed = $applications->where('status', VendorApplication::STATUS_CONFIRMED);
        $decided = $applications->whereNotNull('decided_at');

        $paidByCurrency = $applications
            ->whereIn('status', [VendorApplication::STATUS_PAID, VendorApplication::STATUS_CONFIRMED])
            ->groupBy('fee_currency')
            ->map(fn ($rows) => $rows->sum(fn ($a) => (float) $a->effectiveFee()));

        return response()->json([
            'data' => [
                'total_applications' => $applications->count(),
                'total_confirmed' => $confirmed->count(),
                // Of the decisions actually made — pending applications must not
                // drag an acceptance rate down.
                'acceptance_rate' => $decided->count() > 0
                    ? round($decided->whereIn('status', VendorApplication::STATUSES_HOLDING_A_SLOT)->count() / $decided->count() * 100)
                    : null,
                'paid_by_currency' => $paidByCurrency,
                'last_participation' => $confirmed
                    ->sortByDesc(fn ($a) => $a->event?->starts_at)
                    ->first()?->event?->starts_at?->toIso8601String(),
                'editions' => $confirmed->map(fn ($a) => [
                    'event' => $a->event?->title,
                    'starts_at' => $a->event?->starts_at?->toIso8601String(),
                ])->values(),
            ],
        ]);
    }
}
