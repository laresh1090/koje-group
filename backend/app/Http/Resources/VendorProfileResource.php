<?php

namespace App\Http\Resources;

use App\Models\VendorProfile;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A vendor profile as the OWNER or the public sees it.
 *
 * `internal_notes` is deliberately absent, not merely nulled. A key present with
 * a null value is one serializer change away from carrying the note itself, and
 * that note is written by admins for admins. Admin listings use
 * AdminVendorProfileResource instead.
 *
 * @mixin VendorProfile
 */
class VendorProfileResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'slug' => $this->slug,
            'business_name' => $this->business_name,
            'contact_name' => $this->contact_name,
            'email' => $this->email,
            'phone' => $this->phone,
            'location' => $this->location,
            'category' => $this->category,
            'description' => $this->description,
            'years_in_operation' => $this->years_in_operation,
            'employee_count' => $this->employee_count,
            'registration_status' => $this->registration_status,
            'website' => $this->website,
            'instagram' => $this->instagram,
            'tiktok' => $this->tiktok,
            'facebook' => $this->facebook,
            'x_handle' => $this->x_handle,
            'logo_path' => $this->logo_path,
            'is_public' => $this->is_public,
            'created_at' => $this->created_at?->toIso8601String(),

            'photos' => VendorProfilePhotoResource::collection($this->whenLoaded('photos')),

            'applications' => VendorApplicationResource::collection(
                $this->whenLoaded('applications')
            ),
        ];
    }
}
