<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\OriginalsCollectionResource;
use App\Http\Resources\OriginalsMeasurementFieldResource;
use App\Http\Resources\OriginalsOutfitResource;
use App\Models\OriginalsCollection;
use App\Models\OriginalsMeasurementField;
use App\Models\OriginalsOutfit;
use App\Models\OriginalsSetting;
use App\Support\CatalogueCache;
use Illuminate\Http\JsonResponse;

/**
 * The public Koje Originals shop: catalogue, one outfit, and the measuring guide.
 */
class OriginalsController extends Controller
{
    /**
     * Every active collection and every visible outfit, in ONE request.
     *
     * The catalogue is small (tens of outfits, not thousands), and the home,
     * collection and filter views all need both lists — one round trip beats
     * three, especially on mobile.
     */
    public function catalogue(): JsonResponse
    {
        return response()->json(
            CatalogueCache::remember(CatalogueCache::ORIGINALS, fn () => $this->buildCatalogue())
        );
    }

    /** @return array<string, mixed> plain arrays, so the result can be cached */
    private function buildCatalogue(): array
    {
        $collections = OriginalsCollection::where('is_active', true)
            ->orderBy('position')->orderBy('id')->get();

        $outfits = OriginalsOutfit::visible()
            ->with(['collection', 'images', 'fabrics'])
            ->orderBy('position')->orderBy('id')
            ->get();

        return [
            'collections' => OriginalsCollectionResource::collection($collections)->resolve(request()),
            'outfits' => OriginalsOutfitResource::collection($outfits)->resolve(request()),
        ];
    }

    public function show(OriginalsOutfit $outfit): OriginalsOutfitResource
    {
        $outfit->load(['collection', 'images', 'fabrics']);
        abort_unless($outfit->isVisible(), 404);

        return new OriginalsOutfitResource($outfit);
    }

    /** The measurements the order form asks for, and the guide video. */
    public function guide(): JsonResponse
    {
        return response()->json([
            'measurement_fields' => OriginalsMeasurementFieldResource::collection(
                OriginalsMeasurementField::active()->get()
            ),
            'video' => OriginalsSetting::current()->guideVideo(),
        ]);
    }
}
