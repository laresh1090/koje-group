<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Api\Admin\Concerns\PaginatesAdminLists;
use App\Http\Controllers\Controller;
use App\Http\Resources\EssentialsOrderResource;
use App\Models\EssentialsOrder;
use App\Services\EssentialsOrderDesk;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * The Koje Essentials order desk: list, open, move along, export.
 */
class AdminEssentialsOrderController extends Controller
{
    use PaginatesAdminLists;

    public function index(Request $request): AnonymousResourceCollection
    {
        $orders = $this->filtered($request)
            ->withCount('items')
            ->withSum('items as qty_count', 'qty')
            ->latest()
            ->paginate(self::PER_PAGE);

        return EssentialsOrderResource::collection($orders)->additional([
            'statuses' => EssentialsOrder::STATUSES,
            'counts' => EssentialsOrder::selectRaw('status, count(*) as total')->groupBy('status')->pluck('total', 'status')->map(fn ($n) => (int) $n),
            'attention' => EssentialsOrder::where('needs_attention', true)->count(),
        ]);
    }

    public function show(EssentialsOrder $order): EssentialsOrderResource
    {
        return new EssentialsOrderResource($order->load(['items', 'events.user', 'payments']));
    }

    /** Staff notes only; status goes through status(). */
    public function update(Request $request, EssentialsOrder $order): EssentialsOrderResource
    {
        $data = $request->validate(['admin_notes' => ['nullable', 'string', 'max:5000']]);
        $order->update($data);

        return $this->show($order);
    }

    public function status(Request $request, EssentialsOrder $order, EssentialsOrderDesk $desk): EssentialsOrderResource
    {
        $data = $request->validate([
            'status' => ['required', Rule::in(array_keys(EssentialsOrder::STATUSES))],
            'note' => ['nullable', 'string', 'max:1000'],
            'restock' => ['sometimes', 'boolean'],
        ]);

        $order = $desk->move($order, $data['status'], $data['note'] ?? null, $data['restock'] ?? true, $request->user()->id);

        return $this->show($order);
    }

    /** Clear the "needs attention" flag once staff have dealt with it. */
    public function resolve(Request $request, EssentialsOrder $order): EssentialsOrderResource
    {
        $data = $request->validate(['note' => ['nullable', 'string', 'max:1000']]);

        if ($order->needs_attention) {
            $order->update(['needs_attention' => false]);
            $order->logStatus($order->status, $order->status, 'Marked resolved.'.($data['note'] ?? null ? ' '.$data['note'] : ''), $request->user()->id);
        }

        return $this->show($order);
    }

    /** CSV of the orders matching the list's current filters, one row per item. */
    public function export(Request $request): StreamedResponse
    {
        $query = $this->filtered($request)->with('items')->latest();

        return response()->streamDownload(function () use ($query) {
            $out = fopen('php://output', 'w');
            fputcsv($out, [
                'Order', 'Placed', 'Paid', 'Status', 'Customer', 'Email', 'Phone', 'Method', 'Zone / pickup',
                'Address', 'City', 'State', 'Item', 'Size', 'Colour', 'Qty', 'Unit price', 'Line total',
                'Subtotal', 'Delivery fee', 'Discount', 'Order total', 'Needs attention',
            ]);

            $query->chunk(200, function ($orders) use ($out) {
                foreach ($orders as $o) {
                    foreach ($o->items as $i => $item) {
                        $first = $i === 0;
                        fputcsv($out, [
                            $o->reference,
                            $o->created_at?->format('Y-m-d H:i'),
                            $o->paid_at?->format('Y-m-d H:i'),
                            EssentialsOrder::STATUSES[$o->status] ?? $o->status,
                            $o->name, $o->email, $o->phone,
                            $o->method === 'pickup' ? 'Pickup' : 'Delivery',
                            $o->place_name,
                            $o->address, $o->city, $o->state,
                            $item->name, $item->size, $item->color, $item->qty,
                            (float) $item->unit_price, (float) $item->line_total,
                            // Order money only on its first line, so a column sum is right.
                            $first ? (float) $o->subtotal : '',
                            $first ? (float) $o->delivery_fee : '',
                            $first ? (float) $o->discount : '',
                            $first ? (float) $o->total : '',
                            $o->needs_attention ? 'Yes' : '',
                        ]);
                    }
                }
            });

            fclose($out);
        }, 'essentials-orders-'.now()->format('Y-m-d').'.csv', ['Content-Type' => 'text/csv']);
    }

    /** @return Builder<EssentialsOrder> */
    protected function filtered(Request $request): Builder
    {
        $request->validate([
            'status' => ['nullable', Rule::in(array_keys(EssentialsOrder::STATUSES))],
            'method' => ['nullable', Rule::in(EssentialsOrder::METHODS)],
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date'],
        ]);

        return EssentialsOrder::query()
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->string('status')))
            ->when($request->filled('method'), fn ($q) => $q->where('method', $request->string('method')))
            ->when($request->boolean('attention'), fn ($q) => $q->where('needs_attention', true))
            ->when($request->filled('from'), fn ($q) => $q->whereDate('created_at', '>=', $request->date('from')))
            ->when($request->filled('to'), fn ($q) => $q->whereDate('created_at', '<=', $request->date('to')))
            ->when($request->filled('search'), function ($q) use ($request) {
                $term = '%'.$request->string('search').'%';
                $q->where(fn ($w) => $w->where('reference', 'like', $term)
                    ->orWhere('name', 'like', $term)
                    ->orWhere('email', 'like', $term)
                    ->orWhere('phone', 'like', $term));
            });
    }
}
