<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\EssentialsDeliveryZone;
use App\Models\EssentialsPickupPoint;
use App\Support\CatalogueCache;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Delivery zones and pickup points: two small lists with the same actions
 * (add, edit, reorder, switch off, delete). The route decides which one via
 * the {kind} segment: "delivery-zones" or "pickup-points".
 *
 * Phase 2 (orders) keeps a snapshot of the zone/pickup name and fee on each
 * order, so editing or deleting one never changes an order already placed.
 */
class AdminEssentialsDeliveryController extends Controller
{
    public function index(string $kind): JsonResponse
    {
        return response()->json([
            'data' => $this->model($kind)::query()->orderBy('position')->orderBy('id')->get(),
        ]);
    }

    public function store(Request $request, string $kind): JsonResponse
    {
        $class = $this->model($kind);
        $row = $class::create([
            ...$this->validated($request, $kind),
            'position' => (int) $class::max('position') + 1,
        ]);

        return response()->json(['data' => $row], 201);
    }

    public function update(Request $request, string $kind, int $id): JsonResponse
    {
        $row = $this->model($kind)::findOrFail($id);
        $row->update($this->validated($request, $kind));

        return response()->json(['data' => $row]);
    }

    /** Save a new display order: an array of ids, first to last. */
    public function reorder(Request $request, string $kind): JsonResponse
    {
        $class = $this->model($kind);
        $ids = $request->validate([
            'ids' => ['required', 'array'],
            'ids.*' => ['integer', 'exists:'.(new $class)->getTable().',id'],
        ])['ids'];

        foreach (array_values($ids) as $i => $id) {
            $class::whereKey($id)->update(['position' => $i]);
        }

        // Bulk position updates fire no model events.
        CatalogueCache::forget(CatalogueCache::ESSENTIALS);

        return response()->json(['message' => 'Order saved.']);
    }

    public function destroy(string $kind, int $id): JsonResponse
    {
        $this->model($kind)::findOrFail($id)->delete();

        return response()->json(['message' => 'Deleted.']);
    }

    /** @return class-string<Model> */
    protected function model(string $kind): string
    {
        return match ($kind) {
            'delivery-zones' => EssentialsDeliveryZone::class,
            'pickup-points' => EssentialsPickupPoint::class,
            default => abort(404),
        };
    }

    /** @return array<string, mixed> */
    protected function validated(Request $request, string $kind): array
    {
        return $request->validate($kind === 'delivery-zones' ? [
            'name' => ['required', 'string', 'max:120'],
            'areas' => ['nullable', 'string', 'max:500'],
            'fee' => ['required', 'numeric', 'min:0'],
            'eta' => ['nullable', 'string', 'max:120'],
            'is_active' => ['boolean'],
        ] : [
            'name' => ['required', 'string', 'max:120'],
            'address' => ['required', 'string', 'max:500'],
            'hours' => ['nullable', 'string', 'max:120'],
            'fee' => ['required', 'numeric', 'min:0'],
            'is_active' => ['boolean'],
        ]);
    }
}
