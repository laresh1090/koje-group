<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Models\EventVendorResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Curating the vendor marketing kit, and writing the event guide.
 *
 * Files come from the existing media library rather than a second uploader:
 * the same logo serves five editions, and re-uploading it per market would make
 * "which logo is current" unanswerable.
 */
class AdminVendorResourceController extends Controller
{
    public function index(Event $event): JsonResponse
    {
        $resources = $event->vendorResources()
            ->with('asset')
            ->withCount('downloads')
            ->orderBy('position')
            ->get()
            ->map(fn (EventVendorResource $r) => [
                'id' => $r->id,
                'kind' => $r->kind,
                'title' => $r->title,
                'description' => $r->description,
                'position' => $r->position,
                'media_asset_id' => $r->media_asset_id,
                'url' => $r->asset?->absolute_url,
                'mime' => $r->asset?->mime,
                // Which assets vendors actually use, and which nobody opens.
                'downloads_count' => $r->downloads_count,
            ]);

        return response()->json(['data' => $resources]);
    }

    public function store(Request $request, Event $event): JsonResponse
    {
        $data = $request->validate([
            'media_asset_id' => ['required', 'integer', 'exists:media_assets,id'],
            'kind' => ['required', Rule::in(EventVendorResource::KINDS)],
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:2000'],
        ]);

        $resource = $event->vendorResources()->create([
            ...$data,
            'position' => (int) $event->vendorResources()->max('position') + 1,
        ]);

        return response()->json(['data' => $resource->load('asset')], 201);
    }

    public function update(Request $request, EventVendorResource $resource): JsonResponse
    {
        $data = $request->validate([
            'kind' => ['sometimes', Rule::in(EventVendorResource::KINDS)],
            'title' => ['sometimes', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:2000'],
            'position' => ['sometimes', 'integer', 'min:0'],
        ]);

        $resource->update($data);

        return response()->json(['data' => $resource->load('asset')]);
    }

    /**
     * Remove a file from the kit.
     *
     * The underlying media asset is left alone — it may be in another edition's
     * kit, or in a campaign — and download records survive via nullOnDelete, so
     * the history of who took what is not rewritten by tidying up a list.
     */
    public function destroy(EventVendorResource $resource): JsonResponse
    {
        $resource->delete();

        return response()->json(['message' => 'Removed from the vendor kit.']);
    }

    /**
     * The event guide, the marketing copy, and the agreement text.
     *
     * All three are prose that differs per edition and per venue, so they are
     * rich-text fields on the event rather than fifteen structured columns an
     * admin has to fill in one at a time.
     */
    public function updateGuide(Request $request, Event $event): JsonResponse
    {
        $data = $request->validate([
            'vendor_guide' => ['nullable', 'string'],
            'vendor_marketing_copy' => ['nullable', 'string'],
            'agreement_body' => ['nullable', 'string'],
            'agreement_version' => ['nullable', 'string', 'max:20'],
        ]);

        // Publishing a new agreement version does NOT clear existing
        // acceptances. Those vendors genuinely accepted the older version, and
        // silently re-prompting people who already agreed is worse than showing
        // an admin that some acceptances are against v1. The admin list surfaces
        // the mismatch; a human decides what it means.
        $event->update($data);

        return response()->json([
            'data' => [
                'vendor_guide' => $event->vendor_guide,
                'vendor_marketing_copy' => $event->vendor_marketing_copy,
                'agreement_body' => $event->agreement_body,
                'agreement_version' => $event->agreement_version,
            ],
        ]);
    }
}
