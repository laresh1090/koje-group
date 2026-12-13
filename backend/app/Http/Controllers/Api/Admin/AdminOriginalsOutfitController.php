<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\OriginalsOutfitResource;
use App\Models\OriginalsOutfit;
use App\Support\CatalogueCache;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Outfits, edited as one document: details, photos and fabrics in a single
 * save. Photos are uploaded first through /admin/uploads/image and sent here as
 * their returned paths, in display order.
 */
class AdminOriginalsOutfitController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $outfits = OriginalsOutfit::with(['collection', 'images', 'fabrics'])
            ->withCount('orders')
            ->when($request->filled('collection'), fn ($q) => $q->whereHas(
                'collection', fn ($c) => $c->where('slug', $request->string('collection'))
            ))
            ->orderBy('position')->orderBy('id')
            ->get();

        return OriginalsOutfitResource::collection($outfits);
    }

    public function show(OriginalsOutfit $outfit): OriginalsOutfitResource
    {
        return new OriginalsOutfitResource($outfit->load(['collection', 'images', 'fabrics'])->loadCount('orders'));
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validated($request);

        $outfit = DB::transaction(function () use ($data) {
            $outfit = OriginalsOutfit::create([
                ...$this->attributes($data),
                'position' => $data['position'] ?? (int) OriginalsOutfit::max('position') + 1,
            ]);
            $this->syncImages($outfit, $data['images'] ?? []);
            $this->syncFabrics($outfit, $data['fabrics']);

            return $outfit;
        });

        return (new OriginalsOutfitResource($outfit->load(['collection', 'images', 'fabrics'])))->response()->setStatusCode(201);
    }

    public function update(Request $request, OriginalsOutfit $outfit): OriginalsOutfitResource
    {
        $data = $this->validated($request);

        DB::transaction(function () use ($outfit, $data) {
            $outfit->update($this->attributes($data));
            $this->syncImages($outfit, $data['images'] ?? []);
            $this->syncFabrics($outfit, $data['fabrics']);
        });

        return new OriginalsOutfitResource($outfit->fresh(['collection', 'images', 'fabrics']));
    }

    /** Save a new display order: an array of outfit ids, first to last. */
    public function reorder(Request $request): JsonResponse
    {
        $ids = $request->validate([
            'ids' => ['required', 'array'],
            'ids.*' => ['integer', 'exists:originals_outfits,id'],
        ])['ids'];

        foreach (array_values($ids) as $i => $id) {
            OriginalsOutfit::whereKey($id)->update(['position' => $i]);
        }

        // Bulk position updates fire no model events.
        CatalogueCache::forget(CatalogueCache::ORIGINALS);

        return response()->json(['message' => 'Order saved.']);
    }

    /**
     * Blocked once anyone has ordered it — the orders keep their snapshot, but
     * losing the outfit row loses its photos from the order desk. Unpublish
     * instead.
     */
    public function destroy(OriginalsOutfit $outfit): JsonResponse
    {
        if ($outfit->orders()->exists()) {
            throw ValidationException::withMessages([
                'outfit' => ['This outfit has orders. Unpublish it instead of deleting it.'],
            ]);
        }

        $outfit->delete();

        return response()->json(['message' => 'Outfit deleted.']);
    }

    /** @return array<string, mixed> */
    protected function validated(Request $request): array
    {
        return $request->validate([
            'collection_id' => ['required', 'integer', 'exists:originals_collections,id'],
            'name' => ['required', 'string', 'max:255'],
            'gender' => ['required', Rule::in(OriginalsOutfit::GENDERS)],
            'summary' => ['nullable', 'string', 'max:500'],
            'description' => ['nullable', 'string', 'max:5000'],
            'lead_time' => ['nullable', 'string', 'max:60'],
            'details' => ['nullable', 'array', 'max:20'],
            'details.*' => ['string', 'max:200'],
            'is_featured' => ['boolean'],
            'is_published' => ['boolean'],
            'position' => ['nullable', 'integer', 'min:0'],

            'images' => ['nullable', 'array', 'max:12'],
            'images.*' => ['string', 'max:255'],

            // At least one fabric: an outfit with no price cannot be ordered.
            'fabrics' => ['required', 'array', 'min:1', 'max:20'],
            'fabrics.*.id' => ['nullable', 'integer'],
            'fabrics.*.name' => ['required', 'string', 'max:120'],
            'fabrics.*.note' => ['nullable', 'string', 'max:255'],
            'fabrics.*.price' => ['required', 'numeric', 'min:0'],
            'fabrics.*.is_active' => ['boolean'],
        ], [], [
            'fabrics.*.name' => 'fabric name',
            'fabrics.*.price' => 'fabric price',
        ]);
    }

    /** @return array<string, mixed> */
    protected function attributes(array $data): array
    {
        return [
            'originals_collection_id' => $data['collection_id'],
            'name' => $data['name'],
            'gender' => $data['gender'],
            'summary' => $data['summary'] ?? null,
            'description' => $data['description'] ?? null,
            'lead_time' => $data['lead_time'] ?? null,
            'details' => array_values(array_filter($data['details'] ?? [], 'filled')),
            'is_featured' => $data['is_featured'] ?? false,
            'is_published' => $data['is_published'] ?? true,
            ...(isset($data['position']) ? ['position' => $data['position']] : []),
        ];
    }

    /** Replace the photo list with the one sent, keeping its order. */
    protected function syncImages(OriginalsOutfit $outfit, array $paths): void
    {
        $outfit->images()->delete();

        foreach (array_values($paths) as $i => $path) {
            $outfit->images()->create(['path' => $path, 'position' => $i]);
        }
    }

    /**
     * Update fabrics in place by id, add new ones, and remove the rest.
     *
     * Updating in place (not delete-and-recreate) keeps each fabric's id stable,
     * so an order's link to the fabric it was placed in survives an edit.
     * Fabrics an order points at are retired instead of deleted.
     */
    protected function syncFabrics(OriginalsOutfit $outfit, array $fabrics): void
    {
        $kept = [];

        foreach (array_values($fabrics) as $i => $f) {
            $attrs = [
                'name' => $f['name'],
                'note' => $f['note'] ?? null,
                'price' => $f['price'],
                'is_active' => $f['is_active'] ?? true,
                'position' => $i,
            ];

            $existing = isset($f['id']) ? $outfit->fabrics()->whereKey($f['id'])->first() : null;
            $kept[] = $existing
                ? tap($existing)->update($attrs)->id
                : $outfit->fabrics()->create($attrs)->id;
        }

        $outfit->fabrics()->whereNotIn('id', $kept)->get()->each(function ($fabric) {
            DB::table('originals_orders')->where('originals_fabric_id', $fabric->id)->exists()
                ? $fabric->update(['is_active' => false])
                : $fabric->delete();
        });
    }
}
