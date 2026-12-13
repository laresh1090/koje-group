<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Models\EventCheckIn;
use App\Models\EventDonation;
use App\Models\EventRegistration;
use App\Models\FormDefinition;
use App\Models\FormSubmission;
use App\Models\Payment;
use App\Models\VendorApplication;
use App\Models\VendorStallType;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

/**
 * One edition, at a glance.
 *
 * WRITTEN AS GROUPED QUERIES ON PURPOSE. The naive version of this page is
 * roughly twenty COUNT(*) statements — one per number on screen — and this
 * codebase has already been bitten by exactly that shape twice, in
 * Event::isFull() and Event::feedbackEnabled(). One query per table, grouped by
 * status, shaped in PHP.
 *
 * Money is grouped by currency and never summed across. That rule is stated
 * outright in the event_donations migration and followed by
 * AdminDonationController::summary; it holds here too, even while NGN is the
 * only live currency.
 *
 * Every number is meant to be clickable in the UI. A count with no way to see
 * what it counts is a dead end — if an admin reads "Payment pending: 7", they
 * need those seven.
 */
class AdminEventOverviewController extends Controller
{
    public function show(Event $event): JsonResponse
    {
        return response()->json([
            'data' => [
                'event' => [
                    'id' => $event->id,
                    'slug' => $event->slug,
                    'title' => $event->title,
                    'starts_at' => $event->starts_at?->toIso8601String(),
                    'is_published' => $event->is_published,
                    'vendor_applications_enabled' => $event->vendor_applications_enabled,
                    'accepts_vendor_applications' => $event->acceptsVendorApplications(),
                    'vendor_capacity' => $event->vendor_capacity,
                ],
                'vendors' => $this->vendors($event),
                'stalls' => $this->stalls($event),
                'guests' => $this->guests($event),
                'volunteers' => $this->volunteers($event),
                'money' => $this->money($event),
                'check_ins' => $this->checkIns($event),
            ],
        ]);
    }

    /**
     * One query, grouped by status — not one per status.
     *
     * @return array<string, int>
     */
    protected function vendors(Event $event): array
    {
        $byStatus = VendorApplication::query()
            ->where('event_id', $event->id)
            ->select('status', DB::raw('COUNT(*) as total'))
            ->groupBy('status')
            ->pluck('total', 'status');

        $sum = fn (array $statuses) => (int) collect($statuses)
            ->sum(fn (string $s) => (int) ($byStatus[$s] ?? 0));

        return [
            'total' => (int) $byStatus->sum(),
            'submitted' => $sum([
                VendorApplication::STATUS_SUBMITTED,
                VendorApplication::STATUS_UNDER_REVIEW,
            ]),
            'accepted' => $sum([
                VendorApplication::STATUS_ACCEPTED,
                VendorApplication::STATUS_AWAITING_PAYMENT,
                VendorApplication::STATUS_PAID,
                VendorApplication::STATUS_CONFIRMED,
            ]),
            'awaiting_payment' => $sum([
                VendorApplication::STATUS_ACCEPTED,
                VendorApplication::STATUS_AWAITING_PAYMENT,
            ]),
            'paid' => $sum([
                VendorApplication::STATUS_PAID,
                VendorApplication::STATUS_CONFIRMED,
            ]),
            'confirmed' => $sum([VendorApplication::STATUS_CONFIRMED]),
            'waitlisted' => $sum([VendorApplication::STATUS_WAITLISTED]),
            'rejected' => $sum([VendorApplication::STATUS_REJECTED]),
            'expired' => $sum([VendorApplication::STATUS_EXPIRED]),
            'withdrawn' => $sum([
                VendorApplication::STATUS_WITHDRAWN,
                VendorApplication::STATUS_CANCELLED,
            ]),
            'returning' => (int) VendorApplication::where('event_id', $event->id)
                ->where('is_returning', true)
                ->count(),
        ];
    }

    /**
     * How full each tier is — the number an admin needs before accepting more.
     *
     * @return list<array<string, mixed>>
     */
    protected function stalls(Event $event): array
    {
        return VendorStallType::query()
            ->where('event_id', $event->id)
            ->withCount('holdingApplications')
            ->orderBy('position')
            ->get()
            ->map(fn (VendorStallType $t) => [
                'id' => $t->id,
                'name' => $t->name,
                'amount' => $t->amount,
                'currency' => $t->currency,
                'capacity' => $t->capacity,
                'taken' => $t->occupiedCount(),
                'remaining' => $t->remaining(),
                'is_active' => $t->is_active,
            ])
            ->all();
    }

    /**
     * @return array<string, int>
     */
    protected function guests(Event $event): array
    {
        return [
            'registered' => (int) EventRegistration::where('event_id', $event->id)->count(),
            'capacity' => (int) ($event->capacity ?? 0),
        ];
    }

    /**
     * @return array<string, int>
     */
    protected function volunteers(Event $event): array
    {
        $byStatus = FormSubmission::query()
            ->where('event_id', $event->id)
            ->whereHas('form', fn ($q) => $q->where('key', FormDefinition::KEY_VOLUNTEER))
            ->select('status', DB::raw('COUNT(*) as total'))
            ->groupBy('status')
            ->pluck('total', 'status');

        return [
            'total' => (int) $byStatus->sum(),
            'pending' => (int) ($byStatus[FormSubmission::STATUS_PENDING] ?? 0),
            'accepted' => (int) ($byStatus[FormSubmission::STATUS_ACCEPTED] ?? 0),
        ];
    }

    /**
     * Verified payments and self-reported pledges, kept SEPARATE and each
     * grouped by currency.
     *
     * Merging them would be the single most misleading thing this page could
     * do: a pledge is what someone said they would send, a payment is what a
     * gateway confirmed arrived.
     *
     * @return array<string, mixed>
     */
    protected function money(Event $event): array
    {
        $applicationIds = VendorApplication::where('event_id', $event->id)->pluck('id');

        $payments = Payment::query()
            ->where('payable_type', (new VendorApplication)->getMorphClass())
            ->whereIn('payable_id', $applicationIds)
            ->select('currency', 'status', DB::raw('COUNT(*) as count'), DB::raw('SUM(amount) as total'))
            ->groupBy('currency', 'status')
            ->get();

        $pledges = EventDonation::query()
            ->where('event_id', $event->id)
            ->where('status', '!=', EventDonation::STATUS_VOID)
            ->select('currency', DB::raw('COUNT(*) as count'), DB::raw('SUM(pledged_amount) as total'))
            ->groupBy('currency')
            ->get();

        return [
            'payments' => $payments
                ->groupBy('currency')
                ->map(fn ($rows) => [
                    'received' => (float) ($rows->firstWhere('status', Payment::STATUS_SUCCESS)->total ?? 0),
                    'pending' => (float) ($rows->firstWhere('status', Payment::STATUS_PENDING)->total ?? 0),
                    'count' => (int) $rows->sum('count'),
                ]),

            // Labelled as pledges everywhere it is shown. Never revenue.
            'pledges' => $pledges
                ->keyBy('currency')
                ->map(fn ($row) => [
                    'total' => (float) $row->total,
                    'count' => (int) $row->count,
                ]),
        ];
    }

    /**
     * @return array<string, int>
     */
    protected function checkIns(Event $event): array
    {
        $byType = EventCheckIn::query()
            ->where('event_id', $event->id)
            ->select('checkable_type', DB::raw('COUNT(*) as total'))
            ->groupBy('checkable_type')
            ->pluck('total', 'checkable_type');

        return [
            'vendors' => (int) ($byType[(new VendorApplication)->getMorphClass()] ?? 0),
            'guests' => (int) ($byType[(new EventRegistration)->getMorphClass()] ?? 0),
            'volunteers' => (int) ($byType[(new FormSubmission)->getMorphClass()] ?? 0),
            'total' => (int) $byType->sum(),
        ];
    }
}
