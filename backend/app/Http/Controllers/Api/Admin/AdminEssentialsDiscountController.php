<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\EssentialsCategory;
use App\Models\EssentialsDiscount;
use App\Models\EssentialsOrder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/** Koje Essentials discount codes: list, add, edit, switch off, see who used them. */
class AdminEssentialsDiscountController extends Controller
{
    public function index(): JsonResponse
    {
        $discounts = EssentialsDiscount::query()
            ->withSum('redemptions as discounted', 'amount')
            ->latest()
            ->get();

        return response()->json(['data' => $discounts->map(fn ($d) => $this->present($d))->all()]);
    }

    public function store(Request $request): JsonResponse
    {
        $discount = EssentialsDiscount::create($this->validated($request));

        return response()->json(['data' => $this->present($discount)], 201);
    }

    public function update(Request $request, EssentialsDiscount $discount): JsonResponse
    {
        $discount->update($this->validated($request, $discount));

        return response()->json(['data' => $this->present($discount->fresh())]);
    }

    public function toggle(Request $request, EssentialsDiscount $discount): JsonResponse
    {
        $discount->update($request->validate(['is_active' => ['required', 'boolean']]));

        return response()->json(['data' => $this->present($discount)]);
    }

    public function destroy(EssentialsDiscount $discount): JsonResponse
    {
        if ($discount->uses > 0 || EssentialsOrder::where('essentials_discount_id', $discount->id)->exists()) {
            return response()->json([
                'message' => 'Orders have used this code, so it is kept for the records. Switch it off instead.',
            ], 422);
        }

        $discount->delete();

        return response()->json(['message' => 'Code deleted.']);
    }

    /** Paid orders that used the code. */
    public function redemptions(EssentialsDiscount $discount): JsonResponse
    {
        $rows = $discount->redemptions()->with('order:id,reference,name,total,status')->latest('id')->get();

        return response()->json(['data' => $rows->map(fn ($r) => [
            'id' => $r->id,
            'email' => $r->email,
            'amount' => $r->amount,
            'at' => $r->created_at?->toIso8601String(),
            'order' => $r->order ? [
                'reference' => $r->order->reference,
                'name' => $r->order->name,
                'total' => (float) $r->order->total,
                'status_label' => EssentialsOrder::STATUSES[$r->order->status] ?? $r->order->status,
            ] : null,
        ])->all()]);
    }

    private function validated(Request $request, ?EssentialsDiscount $discount = null): array
    {
        $request->merge(['code' => mb_strtoupper(trim((string) $request->input('code')))]);

        $data = $request->validate([
            'code' => ['required', 'string', 'max:40', 'regex:/^[A-Z0-9_-]+$/', Rule::unique('essentials_discounts', 'code')->ignore($discount?->id)],
            'description' => ['nullable', 'string', 'max:255'],
            'type' => ['required', Rule::in(array_keys(EssentialsDiscount::TYPES))],
            'value' => ['required_unless:type,free_delivery', 'nullable', 'numeric', 'min:0', 'max:100000000'],
            'min_subtotal' => ['nullable', 'numeric', 'min:0'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date', 'after:starts_at'],
            'max_uses' => ['nullable', 'integer', 'min:1'],
            'max_uses_per_email' => ['nullable', 'integer', 'min:1'],
            'first_order_only' => ['boolean'],
            'applies_to' => ['required', Rule::in(EssentialsDiscount::APPLIES_TO)],
            'category_ids' => ['required_if:applies_to,categories', 'nullable', 'array'],
            'category_ids.*' => ['integer', Rule::exists(EssentialsCategory::class, 'id')],
            'is_active' => ['boolean'],
        ], [
            'code.regex' => 'Use letters, numbers, - and _ only.',
            'value.required_unless' => 'Enter how much the code takes off.',
            'category_ids.required_if' => 'Pick at least one category.',
            'ends_at.after' => 'The end date must be after the start date.',
        ]);

        if ($data['type'] === 'percent' && ($data['value'] ?? 0) > 100) {
            throw ValidationException::withMessages(['value' => 'A percentage can be 100 at most.']);
        }

        $data['value'] = $data['type'] === 'free_delivery' ? 0 : $data['value'];
        $data['category_ids'] = $data['applies_to'] === 'categories' ? array_values(array_map('intval', $data['category_ids'])) : null;

        return $data;
    }

    private function present(EssentialsDiscount $d): array
    {
        return [
            'id' => $d->id,
            'code' => $d->code,
            'description' => $d->description,
            'type' => $d->type,
            'value' => $d->value,
            'min_subtotal' => $d->min_subtotal,
            'starts_at' => $d->starts_at?->toIso8601String(),
            'ends_at' => $d->ends_at?->toIso8601String(),
            'max_uses' => $d->max_uses,
            'max_uses_per_email' => $d->max_uses_per_email,
            'first_order_only' => $d->first_order_only,
            'uses' => $d->uses,
            'discounted' => (float) ($d->discounted ?? $d->redemptions()->sum('amount')),
            'applies_to' => $d->applies_to,
            'category_ids' => $d->category_ids ?? [],
            'is_active' => $d->is_active,
            'state' => match (true) {
                ! $d->is_active => 'off',
                $d->starts_at?->isFuture() => 'scheduled',
                $d->ends_at?->isPast() => 'expired',
                $d->max_uses !== null && $d->uses >= $d->max_uses => 'used_up',
                default => 'live',
            },
        ];
    }
}
