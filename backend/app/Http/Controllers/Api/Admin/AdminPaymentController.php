<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Api\Admin\Concerns\PaginatesAdminLists;
use App\Http\Controllers\Controller;
use App\Models\Payment;
use App\Models\PaymentRefund;
use App\Models\VendorApplication;
use App\Services\VendorPaymentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * The money ledger.
 *
 * Kept visibly separate from the donations table: donations are self-reported
 * pledges, these are verified payments, and presenting them together would blur
 * the one distinction that matters about both.
 */
class AdminPaymentController extends Controller
{
    use PaginatesAdminLists;

    public function __construct(
        protected VendorPaymentService $payments,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $query = Payment::query()->with('payable')->latest();

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        if ($request->filled('is_manual')) {
            $query->where('is_manual', $request->boolean('is_manual'));
        }

        if ($search = trim((string) $request->query('search'))) {
            $query->where(function ($q) use ($search) {
                $q->where('email', 'like', "%{$search}%")
                    ->orWhere('provider_reference', 'like', "%{$search}%")
                    ->orWhere('our_reference', 'like', "%{$search}%");
            });
        }

        return response()->json($query->paginate(self::PER_PAGE));
    }

    /**
     * Totals, GROUPED BY CURRENCY and never summed across.
     *
     * The same rule AdminDonationController::summary follows, and the one the
     * donations migration states outright: with more than one currency in play,
     * a single combined figure is meaningless.
     */
    public function summary(): JsonResponse
    {
        $rows = Payment::query()
            ->selectRaw('currency, status, COUNT(*) as count, SUM(amount) as total')
            ->groupBy('currency', 'status')
            ->get();

        return response()->json([
            'data' => $rows->groupBy('currency')->map(fn ($byStatus) => [
                'by_status' => $byStatus->mapWithKeys(fn ($r) => [
                    $r->status => ['count' => (int) $r->count, 'total' => (float) $r->total],
                ]),
                'confirmed_total' => (float) $byStatus
                    ->firstWhere('status', Payment::STATUS_SUCCESS)?->total ?? 0,
            ]),
        ]);
    }

    /**
     * Record money that arrived outside the gateway — a bank transfer, usually.
     */
    public function markPaid(Request $request, VendorApplication $application): JsonResponse
    {
        $data = $request->validate([
            'amount' => ['nullable', 'numeric', 'min:0'],
            'currency' => ['nullable', 'string', 'size:3'],
            'reference' => ['nullable', 'string', 'max:255'],
            'channel' => ['nullable', 'string', 'max:30'],
            'paid_at' => ['nullable', 'date'],
        ]);

        $payment = $this->payments->recordManualPayment($application, $data, $request->user());

        return response()->json(['data' => $payment], 201);
    }

    /**
     * Record a refund. Nothing is sent to a gateway — see the migration.
     */
    public function refund(Request $request, Payment $payment): JsonResponse
    {
        $data = $request->validate([
            'amount' => ['required', 'numeric', 'min:0'],
            'reason' => ['nullable', 'string', 'max:2000'],
            'status' => ['nullable', Rule::in(PaymentRefund::STATUSES)],
        ]);

        $refund = $payment->refunds()->create([
            ...$data,
            'currency' => $payment->currency,
            'recorded_by' => $request->user()->id,
        ]);

        // Only a full refund flips the payment itself; a partial one leaves the
        // payment successful, which is what actually happened.
        if ((float) $data['amount'] >= (float) $payment->amount) {
            $payment->update(['status' => Payment::STATUS_REFUNDED]);
        }

        return response()->json(['data' => $refund], 201);
    }
}
