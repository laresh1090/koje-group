<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\VendorStallTypeResource;
use App\Models\Event;
use App\Models\VendorStallType;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\ValidationException;

/**
 * The per-edition price list.
 *
 * Fees vary by stall, so this is where they are set. The amount here is the
 * CURRENT price: it is snapshotted onto an application at acceptance, so editing
 * it changes what future vendors are quoted and never what past ones owe.
 */
class AdminStallTypeController extends Controller
{
    public function index(Event $event): AnonymousResourceCollection
    {
        return VendorStallTypeResource::collection(
            $event->stallTypes()->withCount('holdingApplications')->get()
        );
    }

    public function store(Request $request, Event $event): JsonResponse
    {
        $data = $this->validated($request);

        $stallType = $event->stallTypes()->create([
            ...$data,
            'position' => (int) $event->stallTypes()->max('position') + 1,
        ]);

        return response()->json(new VendorStallTypeResource($stallType), 201);
    }

    public function update(Request $request, VendorStallType $stallType): VendorStallTypeResource
    {
        $data = $this->validated($request);

        // Reducing capacity below what is already taken would make the tier
        // report as over-full and leave admin unable to explain it. Retiring a
        // tier is what is_active is for.
        if (array_key_exists('capacity', $data) && $data['capacity'] !== null) {
            $occupied = $stallType->occupiedCount();

            if ($data['capacity'] < $occupied) {
                throw ValidationException::withMessages([
                    'capacity' => ["{$occupied} vendors already hold a slot here. Set the capacity to {$occupied} or more."],
                ]);
            }
        }

        $stallType->update($data);

        return new VendorStallTypeResource($stallType->loadCount('holdingApplications'));
    }

    /**
     * Deleting is blocked once anything references the tier: an application's
     * assigned_stall_type_id would null out and the record of what that vendor
     * actually bought would be gone. Deactivate instead.
     */
    public function destroy(VendorStallType $stallType): JsonResponse
    {
        if ($stallType->applications()->exists()) {
            throw ValidationException::withMessages([
                'stall_type' => ['Applications are attached to this stall type. Switch it off instead of deleting it.'],
            ]);
        }

        $stallType->delete();

        return response()->json(['message' => 'Stall type deleted.']);
    }

    /**
     * @return array<string, mixed>
     */
    protected function validated(Request $request): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:2000'],
            'amount' => ['required', 'numeric', 'min:0'],
            'currency' => ['nullable', 'string', 'size:3'],
            'capacity' => ['nullable', 'integer', 'min:0'],
            'position' => ['nullable', 'integer', 'min:0'],
            'is_active' => ['nullable', 'boolean'],
        ]);
    }
}
