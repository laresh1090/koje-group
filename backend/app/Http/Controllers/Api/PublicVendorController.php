<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\VendorStallTypeResource;
use App\Models\Event;
use Illuminate\Http\JsonResponse;

/**
 * What a prospective vendor can see before applying: whether the window is open,
 * and what the stalls cost.
 *
 * Public and unauthenticated, because a business decides whether to apply before
 * it decides whether to create an account.
 */
class PublicVendorController extends Controller
{
    public function info(Event $event): JsonResponse
    {
        // Same rule the public event page follows: an unpublished event has no
        // public surface at all.
        if (! $event->is_published) {
            abort(404);
        }

        $stallTypes = $event->stallTypes()
            ->where('is_active', true)
            ->withCount('holdingApplications')
            ->get();

        return response()->json([
            'data' => [
                'event' => [
                    'id' => $event->id,
                    'slug' => $event->slug,
                    'title' => $event->title,
                    'starts_at' => $event->starts_at?->toIso8601String(),
                ],
                'accepts_applications' => $event->acceptsVendorApplications(),
                'closed_reason' => $event->vendorApplicationsClosedReason(),
                'opens_at' => $event->vendor_applications_open_at?->toIso8601String(),
                'closes_at' => $event->vendor_applications_close_at?->toIso8601String(),
                'stall_types' => VendorStallTypeResource::collection($stallTypes),
            ],
        ]);
    }
}
