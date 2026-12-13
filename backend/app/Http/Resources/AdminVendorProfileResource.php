<?php

namespace App\Http\Resources;

use App\Models\VendorProfile;
use Illuminate\Http\Request;

/**
 * A vendor profile as an ADMIN sees it: the public shape plus internal notes,
 * the preferred flag, and participation history.
 *
 * @mixin VendorProfile
 */
class AdminVendorProfileResource extends VendorProfileResource
{
    public function toArray(Request $request): array
    {
        return array_merge(parent::toArray($request), [
            'internal_notes' => $this->internal_notes,
            'is_preferred' => $this->is_preferred,
            'user_id' => $this->user_id,

            // Counted via withCount() on the list query so a page of profiles
            // does not fire a query per row.
            'applications_count' => $this->whenCounted('applications'),
        ]);
    }
}
