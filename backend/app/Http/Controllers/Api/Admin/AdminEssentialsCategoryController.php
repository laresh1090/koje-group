<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\EssentialsCategory;
use App\Support\CatalogueCache;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AdminEssentialsCategoryController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'data' => EssentialsCategory::withCount('products')
                ->orderBy('gender')->orderBy('position')->orderBy('id')->get(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validated($request);

        $category = EssentialsCategory::create([
            ...$data,
            'position' => (int) EssentialsCategory::where('gender', $data['gender'])->max('position') + 1,
        ]);

        return response()->json(['data' => $category->loadCount('products')], 201);
    }

    public function update(Request $request, EssentialsCategory $category): JsonResponse
    {
        $data = $this->validated($request, $category);

        if ($data['gender'] !== $category->gender && $category->products()->exists()) {
            throw ValidationException::withMessages([
                'gender' => ['This category has products. Move them first, or make a new category.'],
            ]);
        }

        $category->update($data);

        return response()->json(['data' => $category->loadCount('products')]);
    }

    /** Save a new display order: an array of category ids, first to last. */
    public function reorder(Request $request): JsonResponse
    {
        $ids = $request->validate([
            'ids' => ['required', 'array'],
            'ids.*' => ['integer', 'exists:essentials_categories,id'],
        ])['ids'];

        foreach (array_values($ids) as $i => $id) {
            EssentialsCategory::whereKey($id)->update(['position' => $i]);
        }

        // Bulk position updates fire no model events.
        CatalogueCache::forget(CatalogueCache::ESSENTIALS);

        return response()->json(['message' => 'Order saved.']);
    }

    /** Only an empty category can go; otherwise switch it off. */
    public function destroy(EssentialsCategory $category): JsonResponse
    {
        if ($category->products()->exists()) {
            throw ValidationException::withMessages([
                'category' => ['Move or delete its products first, or switch the category off instead.'],
            ]);
        }

        $category->delete();

        return response()->json(['message' => 'Category deleted.']);
    }

    /** @return array<string, mixed> */
    protected function validated(Request $request, ?EssentialsCategory $category = null): array
    {
        return $request->validate([
            'gender' => ['required', Rule::in(EssentialsCategory::GENDERS)],
            'name' => [
                'required', 'string', 'max:120',
                Rule::unique('essentials_categories')
                    ->where('gender', $request->input('gender'))
                    ->ignore($category?->id),
            ],
            'is_active' => ['boolean'],
        ], [
            'name.unique' => 'There is already a category with this name for the same gender.',
        ]);
    }
}
