<?php

namespace App\Http\Controllers\Api\Vendor;

use App\Http\Controllers\Controller;
use App\Http\Resources\VendorProfileResource;
use App\Models\VendorProfile;
use App\Models\VendorProfilePhoto;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * The businesses one account runs.
 *
 * A profile is permanent and edition-independent: it is created once and reused
 * for every future market, which is what turns re-applying into confirming
 * details rather than retyping them.
 */
class VendorProfileController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $profiles = VendorProfile::query()
            ->where('user_id', $request->user()->id)
            ->with(['photos', 'applications.event', 'applications.assignedStallType'])
            ->latest()
            ->get();

        return VendorProfileResource::collection($profiles);
    }

    public function show(Request $request, VendorProfile $profile): VendorProfileResource
    {
        $this->authorize('view', $profile);

        return new VendorProfileResource(
            $profile->load(['photos', 'applications.event', 'applications.assignedStallType'])
        );
    }

    public function store(Request $request): JsonResponse
    {
        $this->authorize('create', VendorProfile::class);

        $data = $this->validated($request);

        $profile = VendorProfile::create([
            ...$data,
            'user_id' => $request->user()->id,
        ]);

        return response()->json(
            new VendorProfileResource($profile->load('photos')),
            201
        );
    }

    public function update(Request $request, VendorProfile $profile): VendorProfileResource
    {
        $this->authorize('update', $profile);

        $profile->update($this->validated($request, $profile));

        return new VendorProfileResource($profile->load('photos'));
    }

    /**
     * Attach a photo already uploaded through /admin/uploads/image.
     *
     * The upload endpoint returns a /storage path; this records it against the
     * profile. Splitting the two keeps one upload implementation rather than a
     * second one here.
     */
    public function storePhoto(Request $request, VendorProfile $profile): JsonResponse
    {
        $this->authorize('update', $profile);

        if ($profile->photos()->count() >= VendorProfilePhoto::MAX_PER_PROFILE) {
            throw ValidationException::withMessages([
                'path' => ['You can keep up to '.VendorProfilePhoto::MAX_PER_PROFILE.' photos. Remove one first.'],
            ]);
        }

        $data = $request->validate([
            'path' => ['required', 'string', 'max:2048'],
            'caption' => ['nullable', 'string', 'max:255'],
            'kind' => ['nullable', Rule::in(VendorProfilePhoto::KINDS)],
        ]);

        $photo = $profile->photos()->create([
            ...$data,
            'position' => (int) $profile->photos()->max('position') + 1,
        ]);

        return response()->json($photo, 201);
    }

    public function destroyPhoto(Request $request, VendorProfilePhoto $photo): JsonResponse
    {
        $this->authorize('update', $photo->profile);

        $photo->delete();

        return response()->json(['message' => 'Photo removed.']);
    }

    /**
     * @return array<string, mixed>
     */
    protected function validated(Request $request, ?VendorProfile $profile = null): array
    {
        return $request->validate([
            'business_name' => ['required', 'string', 'max:255'],
            'contact_name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email:filter', 'max:255'],
            'phone' => ['nullable', 'string', 'max:40'],
            'location' => ['nullable', 'string', 'max:255'],
            'category' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:5000'],
            'years_in_operation' => ['nullable', 'integer', 'min:0', 'max:200'],
            'employee_count' => ['nullable', 'integer', 'min:0', 'max:10000'],
            'registration_status' => ['nullable', 'string', 'max:30'],
            'website' => ['nullable', 'url', 'max:255'],
            'instagram' => ['nullable', 'string', 'max:120'],
            'tiktok' => ['nullable', 'string', 'max:120'],
            'facebook' => ['nullable', 'string', 'max:120'],
            'x_handle' => ['nullable', 'string', 'max:120'],
            'logo_path' => ['nullable', 'string', 'max:2048'],

            // Consent for the public directory is the vendor's to give and to
            // take back, so it is editable here rather than admin-only.
            'is_public' => ['nullable', 'boolean'],
        ]);
    }
}
