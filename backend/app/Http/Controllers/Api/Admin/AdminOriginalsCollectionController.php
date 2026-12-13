<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\OriginalsCollectionResource;
use App\Models\OriginalsCollection;
use App\Support\CatalogueCache;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\ValidationException;

class AdminOriginalsCollectionController extends Controller
{
    public function index(): AnonymousResourceCollection
    {
        return OriginalsCollectionResource::collection(
            OriginalsCollection::withCount('outfits')->orderBy('position')->orderBy('id')->get()
        );
    }

    public function store(Request $request): JsonResponse
    {
        $collection = OriginalsCollection::create([
            ...$this->validated($request),
            'position' => (int) OriginalsCollection::max('position') + 1,
        ]);

        return (new OriginalsCollectionResource($collection))->response()->setStatusCode(201);
    }

    public function update(Request $request, OriginalsCollection $collection): OriginalsCollectionResource
    {
        $collection->update($this->validated($request));

        return new OriginalsCollectionResource($collection->loadCount('outfits'));
    }

    /** Save a new display order: an array of collection ids, first to last. */
    public function reorder(Request $request): JsonResponse
    {
        $ids = $request->validate([
            'ids' => ['required', 'array'],
            'ids.*' => ['integer', 'exists:originals_collections,id'],
        ])['ids'];

        foreach (array_values($ids) as $i => $id) {
            OriginalsCollection::whereKey($id)->update(['position' => $i]);
        }

        // Bulk position updates fire no model events.
        CatalogueCache::forget(CatalogueCache::ORIGINALS);

        return response()->json(['message' => 'Order saved.']);
    }

    /** Only an empty collection can go; otherwise switch it off. */
    public function destroy(OriginalsCollection $collection): JsonResponse
    {
        if ($collection->outfits()->exists()) {
            throw ValidationException::withMessages([
                'collection' => ['Move or delete its outfits first, or switch the collection off instead.'],
            ]);
        }

        $collection->delete();

        return response()->json(['message' => 'Collection deleted.']);
    }

    /** @return array<string, mixed> */
    protected function validated(Request $request): array
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'tagline' => ['nullable', 'string', 'max:500'],
            'cover' => ['nullable', 'string', 'max:255'],
            'position' => ['nullable', 'integer', 'min:0'],
            'is_active' => ['boolean'],
        ]);

        $data['cover_image'] = $data['cover'] ?? null;
        unset($data['cover']);

        return array_filter($data, fn ($v, $k) => $k !== 'position' || $v !== null, ARRAY_FILTER_USE_BOTH);
    }
}
