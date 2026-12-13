<?php

namespace App\Http\Resources;

use App\Models\VendorApplication;
use Illuminate\Http\Request;

/**
 * A vendor application as an ADMIN sees it.
 *
 * Extends the vendor-facing resource and adds back exactly the two things it
 * withholds: the private notes and the decision history. Written as an extension
 * rather than a second full resource so the shared fields cannot drift apart —
 * and so the vendor-facing shape stays the default, with privileged fields as
 * the deliberate addition.
 *
 * @mixin VendorApplication
 */
class AdminVendorApplicationResource extends VendorApplicationResource
{
    public function toArray(Request $request): array
    {
        return array_merge(parent::toArray($request), [
            // The internal record: the raw snapshot alongside any override, so
            // an admin can see the discount as a discount.
            'fee_amount' => $this->fee_amount,
            'fee_override_amount' => $this->fee_override_amount,

            'admin_notes' => $this->admin_notes,

            'transitions' => VendorApplicationEventResource::collection(
                $this->whenLoaded('transitions')
            ),
        ]);
    }
}
