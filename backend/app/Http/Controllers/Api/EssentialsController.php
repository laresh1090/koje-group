<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\EssentialsProductResource;
use App\Models\EssentialsCategory;
use App\Models\EssentialsDeliveryZone;
use App\Models\EssentialsPickupPoint;
use App\Models\EssentialsProduct;
use App\Support\CatalogueCache;
use Illuminate\Http\JsonResponse;

/**
 * The public Koje Essentials shop: the whole catalogue in one read, and one product.
 */
class EssentialsController extends Controller
{
    private const WITH = ['category', 'images', 'colors', 'variants'];

    /**
     * Categories, visible products, delivery zones and pickup points in ONE
     * request. The catalogue is small (tens of products), and the shop, product
     * and checkout pages all need it — one round trip beats four on mobile.
     */
    public function catalogue(): JsonResponse
    {
        return response()->json(
            CatalogueCache::remember(CatalogueCache::ESSENTIALS, fn () => $this->buildCatalogue())
        );
    }

    /** @return array<string, mixed> plain arrays, so the result can be cached */
    private function buildCatalogue(): array
    {
        $categories = EssentialsCategory::where('is_active', true)
            ->orderBy('gender')->orderBy('position')->orderBy('id')
            ->get(['id', 'gender', 'name', 'slug']);

        $products = EssentialsProduct::visible()
            ->with(self::WITH)
            ->orderBy('position')->orderBy('id')
            ->get();

        return [
            'categories' => $categories->toArray(),
            'products' => EssentialsProductResource::collection($products)->resolve(request()),
            'delivery_zones' => EssentialsDeliveryZone::active()->get()->map(fn ($z) => [
                'id' => $z->id,
                'name' => $z->name,
                'areas' => $z->areas,
                'fee' => (float) $z->fee,
                'eta' => $z->eta,
            ])->all(),
            'pickup_points' => EssentialsPickupPoint::active()->get()->map(fn ($p) => [
                'id' => $p->id,
                'name' => $p->name,
                'address' => $p->address,
                'hours' => $p->hours,
                'fee' => (float) $p->fee,
            ])->all(),
        ];
    }

    public function show(EssentialsProduct $product): EssentialsProductResource
    {
        $product->load(self::WITH);
        abort_unless($product->isVisible(), 404);

        return new EssentialsProductResource($product);
    }
}
