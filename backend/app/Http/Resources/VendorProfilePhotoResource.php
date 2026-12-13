<?php

namespace App\Http\Resources;

use App\Models\VendorProfilePhoto;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin VendorProfilePhoto */
class VendorProfilePhotoResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'path' => $this->path,
            'caption' => $this->caption,
            'kind' => $this->kind,
            'position' => $this->position,
        ];
    }
}
