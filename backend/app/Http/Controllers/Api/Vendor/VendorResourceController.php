<?php

namespace App\Http\Controllers\Api\Vendor;

use App\Http\Controllers\Controller;
use App\Http\Resources\VendorApplicationResource;
use App\Http\Resources\VendorProfileResource;
use App\Models\EventVendorResource;
use App\Models\VendorApplication;
use App\Models\VendorProfile;
use App\Models\VendorResourceDownload;
use App\Services\VendorChecklistBuilder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * Everything a paid-up vendor gets: the checklist, the marketing kit, the event
 * guide, and the agreement.
 *
 * THE GATE IS HERE, not in the frontend. The dashboard renders locked resources
 * visibly and greyed — that is a courtesy so the feature does not look broken —
 * but a frontend that hides a button protects nothing. Anyone can call the API
 * directly, so `assertUnlocked()` is what actually decides.
 */
class VendorResourceController extends Controller
{
    public function __construct(
        protected VendorChecklistBuilder $checklist,
    ) {}

    /**
     * The whole dashboard in ONE response.
     *
     * Profiles, the current application, its checklist and its resources
     * together. This is the most-loaded authenticated page in the app, and five
     * round trips on a Nigerian mobile connection is a bad first impression.
     */
    public function dashboard(Request $request): JsonResponse
    {
        $profileIds = VendorProfile::where('user_id', $request->user()->id)->pluck('id');

        $profiles = VendorProfile::query()
            ->whereIn('id', $profileIds)
            ->with('photos')
            ->latest()
            ->get();

        $applications = VendorApplication::query()
            ->whereIn('vendor_profile_id', $profileIds)
            ->with(['event' => fn ($q) => $q->withListingData(), 'profile', 'requestedStallType' => fn ($q) => $q->withOccupancy(), 'assignedStallType' => fn ($q) => $q->withOccupancy()])
            ->latest()
            ->get();

        $current = $applications->first();

        return response()->json([
            'data' => [
                'profiles' => VendorProfileResource::collection($profiles),
                'applications' => VendorApplicationResource::collection($applications),
                'current' => $current
                    ? new VendorApplicationResource($current)
                    : null,
                'checklist' => $current ? $this->checklist->build($current) : [],
                'resources' => $current ? $this->resourcesFor($current) : [],
                'guide' => $current ? $this->guideFor($current) : null,
            ],
        ]);
    }

    public function checklist(VendorApplication $application): JsonResponse
    {
        $this->authorize('view', $application);

        return response()->json(['data' => $this->checklist->build($application)]);
    }

    /**
     * The marketing kit. 403 until the fee is paid.
     */
    public function resources(VendorApplication $application): JsonResponse
    {
        $this->authorize('view', $application);
        $this->assertUnlocked($application);

        return response()->json(['data' => $this->resourcesFor($application, true)]);
    }

    /**
     * The event guide — venue, setup, parking, rules. Also gated on payment.
     */
    public function guide(VendorApplication $application): JsonResponse
    {
        $this->authorize('view', $application);
        $this->assertUnlocked($application);

        return response()->json(['data' => $this->guideFor($application, true)]);
    }

    /**
     * Record that this vendor took a file, and hand back its URL.
     *
     * The download itself is served by the storage disk; this only claims the
     * fact and returns where to go. Streaming the bytes through the API would
     * buy nothing and cost a request-lifetime of memory per video.
     */
    public function download(
        VendorApplication $application,
        EventVendorResource $resource,
    ): JsonResponse {
        $this->authorize('view', $application);
        $this->assertUnlocked($application);

        // A resource from a different edition is not theirs to take, even if the
        // id is guessable.
        if ($resource->event_id !== $application->event_id) {
            abort(404);
        }

        VendorResourceDownload::create([
            'vendor_application_id' => $application->id,
            'event_vendor_resource_id' => $resource->id,
        ]);

        $resource->loadMissing('asset');

        return response()->json([
            'data' => [
                'url' => $resource->asset?->absolute_url,
                'title' => $resource->title,
            ],
        ]);
    }

    /**
     * Accept the vendor agreement.
     *
     * Records WHICH version was accepted, not merely that something was. If the
     * text is edited afterwards, that is the difference between a record and a
     * guess.
     */
    public function acceptAgreement(
        Request $request,
        VendorApplication $application,
    ): VendorApplicationResource {
        $this->authorize('view', $application);
        $this->assertUnlocked($application);

        $event = $application->event()->first();

        if (blank($event?->agreement_body)) {
            throw ValidationException::withMessages([
                'agreement' => ['There is no agreement to accept for this event.'],
            ]);
        }

        $request->validate([
            'accepted' => ['required', 'accepted'],
        ]);

        $application->update([
            'agreement_version' => $event->agreement_version ?? '1',
            'agreement_accepted_at' => now(),
        ]);

        return new VendorApplicationResource(
            $application->load(['event', 'profile', 'assignedStallType'])
        );
    }

    /**
     * Resources for an application's edition.
     *
     * When locked, the titles are still returned but the URLs are withheld. A
     * vendor should be able to see what is waiting for them — hiding it entirely
     * makes the feature look broken rather than not yet earned — but the file
     * itself stays behind the payment.
     *
     * @return list<array<string, mixed>>
     */
    protected function resourcesFor(VendorApplication $application, bool $forceUnlocked = false): array
    {
        $unlocked = $forceUnlocked || $this->isUnlocked($application);

        return EventVendorResource::query()
            ->where('event_id', $application->event_id)
            ->with('asset')
            ->orderBy('position')
            ->get()
            ->map(fn (EventVendorResource $r) => [
                'id' => $r->id,
                'kind' => $r->kind,
                'title' => $r->title,
                'description' => $r->description,
                'mime' => $r->asset?->mime,
                'size' => $r->asset?->size,
                'unlocked' => $unlocked,
                'url' => $unlocked ? $r->asset?->absolute_url : null,
            ])
            ->all();
    }

    /**
     * @return array<string, mixed>|null
     */
    protected function guideFor(VendorApplication $application, bool $forceUnlocked = false): ?array
    {
        $event = $application->event ?? $application->event()->first();

        if (! $event) {
            return null;
        }

        $unlocked = $forceUnlocked || $this->isUnlocked($application);

        return [
            'unlocked' => $unlocked,
            'has_guide' => filled($event->vendor_guide),
            'guide' => $unlocked ? $event->vendor_guide : null,
            'marketing_copy' => $unlocked ? $event->vendor_marketing_copy : null,
            'agreement_version' => $event->agreement_version,
            'agreement_body' => $unlocked ? $event->agreement_body : null,
            'venue' => $event->venue,
            'address' => $event->address,
            'starts_at' => $event->starts_at?->toIso8601String(),
        ];
    }

    protected function isUnlocked(VendorApplication $application): bool
    {
        return in_array($application->status, [
            VendorApplication::STATUS_PAID,
            VendorApplication::STATUS_CONFIRMED,
        ], true);
    }

    /**
     * @throws HttpException
     */
    protected function assertUnlocked(VendorApplication $application): void
    {
        abort_unless(
            $this->isUnlocked($application),
            403,
            'Your vendor resources unlock once your participation fee is confirmed.'
        );
    }
}
