<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\EssentialsProductResource;
use App\Models\EssentialsCategory;
use App\Models\EssentialsOrderItem;
use App\Models\EssentialsProduct;
use App\Models\EssentialsSetting;
use App\Support\CatalogueCache;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Products, edited as one document: details, photos, colours and stock in a
 * single save. Photos are uploaded first through /admin/uploads/image and sent
 * here as their returned paths, in display order.
 */
class AdminEssentialsProductController extends Controller
{
    private const WITH = ['category', 'images', 'colors', 'variants'];

    public function index(Request $request): AnonymousResourceCollection
    {
        $products = EssentialsProduct::with(self::WITH)
            ->when($request->filled('search'), fn ($q) => $q->where(fn ($w) => $w
                ->where('name', 'like', '%'.$request->string('search').'%')
                ->orWhere('slug', 'like', '%'.$request->string('search').'%')
                ->orWhereHas('variants', fn ($v) => $v->where('sku', 'like', '%'.$request->string('search').'%'))))
            ->when(in_array($request->query('gender'), EssentialsCategory::GENDERS, true), fn ($q) => $q->where('gender', $request->query('gender')))
            ->when($request->filled('category'), fn ($q) => $q->where('essentials_category_id', $request->integer('category')))
            ->when($request->query('stock') === 'out', fn ($q) => $q->whereDoesntHave('variants', fn ($v) => $v->where('stock', '>', 0)))
            ->when($request->query('stock') === 'low', fn ($q) => $q->whereHas('variants', fn ($v) => $v->whereBetween('stock', [1, EssentialsSetting::lowStock()])))
            ->orderBy('position')->orderBy('id')
            ->get();

        return EssentialsProductResource::collection($products);
    }

    public function show(EssentialsProduct $product): EssentialsProductResource
    {
        return new EssentialsProductResource($product->load(self::WITH));
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validated($request);

        $product = DB::transaction(function () use ($data) {
            $product = EssentialsProduct::create([
                ...$this->attributes($data),
                'position' => $data['position'] ?? (int) EssentialsProduct::max('position') + 1,
            ]);
            $this->syncChildren($product, $data);

            return $product;
        });

        return (new EssentialsProductResource($product->load(self::WITH)))->response()->setStatusCode(201);
    }

    public function update(Request $request, EssentialsProduct $product): EssentialsProductResource
    {
        $data = $this->validated($request, $product);

        DB::transaction(function () use ($product, $data) {
            $product->update($this->attributes($data));
            $this->syncChildren($product, $data);
        });

        return new EssentialsProductResource($product->fresh(self::WITH));
    }

    /** Quick publish / unpublish from the list. */
    public function publish(Request $request, EssentialsProduct $product): EssentialsProductResource
    {
        $product->update($request->validate(['is_published' => ['required', 'boolean']]));

        return new EssentialsProductResource($product->load(self::WITH));
    }

    /** Save a new display order: an array of product ids, first to last. */
    public function reorder(Request $request): JsonResponse
    {
        $ids = $request->validate([
            'ids' => ['required', 'array'],
            'ids.*' => ['integer', 'exists:essentials_products,id'],
        ])['ids'];

        DB::transaction(function () use ($ids) {
            foreach (array_values($ids) as $i => $id) {
                EssentialsProduct::whereKey($id)->update(['position' => $i]);
            }
        });

        // Bulk position updates fire no model events.
        CatalogueCache::forget(CatalogueCache::ESSENTIALS);

        return response()->json(['message' => 'Order saved.']);
    }

    /**
     * Blocked once anyone has ordered it: the orders keep their copy, but the
     * order desk loses the link to the product and its stock. Hide it instead.
     */
    public function destroy(EssentialsProduct $product): JsonResponse
    {
        if (EssentialsOrderItem::where('essentials_product_id', $product->id)->exists()) {
            throw ValidationException::withMessages([
                'product' => ['This product has orders. Untick "Show on the shop" instead of deleting it.'],
            ]);
        }

        $product->delete();

        return response()->json(['message' => 'Product deleted.']);
    }

    /** @return array<string, mixed> */
    protected function validated(Request $request, ?EssentialsProduct $product = null): array
    {
        $data = $request->validate([
            'category_id' => ['required', 'integer', 'exists:essentials_categories,id'],
            'name' => ['required', 'string', 'max:255'],
            'summary' => ['nullable', 'string', 'max:500'],
            'details' => ['nullable', 'array', 'max:20'],
            'details.*' => ['nullable', 'string', 'max:200'],
            'price' => ['required', 'numeric', 'min:0'],
            // The old price, shown struck through. Must be above the selling price.
            'compare_at_price' => ['nullable', 'numeric', 'gt:price'],
            'is_new' => ['boolean'],
            'is_best_seller' => ['boolean'],
            'is_published' => ['boolean'],
            'position' => ['nullable', 'integer', 'min:0'],

            'images' => ['nullable', 'array', 'max:12'],
            'images.*' => ['string', 'max:255'],

            'colors' => ['nullable', 'array', 'max:12'],
            'colors.*.id' => ['nullable', 'integer'],
            'colors.*.name' => ['required', 'string', 'max:60', 'distinct:ignore_case'],
            'colors.*.hex' => ['required', 'string', 'regex:/^#[0-9a-fA-F]{6}$/'],

            'variants' => ['required', 'array', 'min:1', 'max:120'],
            'variants.*.color' => ['nullable', 'string', 'max:60'],
            'variants.*.size' => ['required', Rule::in(EssentialsProduct::SIZES)],
            'variants.*.stock' => ['required', 'integer', 'min:0', 'max:100000'],
            'variants.*.sku' => ['nullable', 'string', 'max:64', 'distinct'],
        ], [
            'compare_at_price.gt' => 'The old price must be higher than the selling price.',
            'colors.*.hex.regex' => 'Each colour needs a swatch like #1f2a44.',
            'variants.required' => 'Add at least one size with stock.',
        ], [
            'colors.*.name' => 'colour name',
            'variants.*.size' => 'size',
            'variants.*.stock' => 'stock',
            'variants.*.sku' => 'SKU',
        ]);

        $colorNames = collect($data['colors'] ?? [])->pluck('name')->map(fn ($n) => mb_strtolower($n));
        $seen = [];
        $errors = [];

        foreach ($data['variants'] as $i => $v) {
            $color = filled($v['color'] ?? null) ? mb_strtolower($v['color']) : null;

            if ($colorNames->isNotEmpty() && ($color === null || ! $colorNames->contains($color))) {
                $errors["variants.$i.color"] = 'Pick one of this product\'s colours for every size.';
            }
            if ($colorNames->isEmpty() && $color !== null) {
                $errors["variants.$i.color"] = 'Add the colour to the colour list first.';
            }

            $key = ($color ?? '').'|'.$v['size'];
            if (isset($seen[$key])) {
                $errors["variants.$i.size"] = "{$v['size']} is listed twice".($color ? " for {$v['color']}" : '').'.';
            }
            $seen[$key] = true;

            if (filled($v['sku'] ?? null) && DB::table('essentials_variants')
                ->where('sku', $v['sku'])
                ->when($product, fn ($q) => $q->where('essentials_product_id', '!=', $product->id))
                ->exists()) {
                $errors["variants.$i.sku"] = "SKU {$v['sku']} is already used by another product.";
            }
        }

        if ($errors) {
            throw ValidationException::withMessages($errors);
        }

        return $data;
    }

    /** @return array<string, mixed> */
    protected function attributes(array $data): array
    {
        $category = EssentialsCategory::findOrFail($data['category_id']);

        return [
            'essentials_category_id' => $category->id,
            // Gender always follows the category, so the two can never disagree.
            'gender' => $category->gender,
            'name' => $data['name'],
            'summary' => $data['summary'] ?? null,
            'details' => array_values(array_filter($data['details'] ?? [], 'filled')),
            'price' => $data['price'],
            'compare_at_price' => $data['compare_at_price'] ?? null,
            'is_new' => $data['is_new'] ?? false,
            'is_best_seller' => $data['is_best_seller'] ?? false,
            'is_published' => $data['is_published'] ?? true,
            ...(isset($data['position']) ? ['position' => $data['position']] : []),
        ];
    }

    protected function syncChildren(EssentialsProduct $product, array $data): void
    {
        // Photos: replace the list with the one sent, keeping its order.
        $product->images()->delete();
        foreach (array_values($data['images'] ?? []) as $i => $path) {
            $product->images()->create(['path' => $path, 'position' => $i]);
        }

        // Colours: update in place by id so variant ids (and later, order
        // links) stay stable; add new ones; remove the rest.
        $colorIds = [];
        foreach (array_values($data['colors'] ?? []) as $i => $c) {
            $attrs = ['name' => $c['name'], 'hex' => strtolower($c['hex']), 'position' => $i];
            $existing = isset($c['id']) ? $product->colors()->whereKey($c['id'])->first() : null;
            $color = $existing ? tap($existing)->update($attrs) : $product->colors()->create($attrs);
            $colorIds[mb_strtolower($c['name'])] = $color->id;
        }
        $product->colors()->whereNotIn('id', array_values($colorIds))->delete();

        // Variants: matched on colour + size, so editing stock keeps the same row.
        $keep = [];
        foreach ($data['variants'] as $v) {
            $colorId = filled($v['color'] ?? null) ? $colorIds[mb_strtolower($v['color'])] : null;
            $variant = $product->variants()->updateOrCreate(
                ['essentials_color_id' => $colorId, 'size' => $v['size']],
                ['stock' => $v['stock'], 'sku' => filled($v['sku'] ?? null) ? $v['sku'] : null],
            );
            $keep[] = $variant->id;
        }
        $product->variants()->whereNotIn('id', $keep)->delete();

        // The query deletes above fire no model events.
        CatalogueCache::forget(CatalogueCache::ESSENTIALS);
    }
}
