<?php

namespace App\Http\Resources;

use App\Models\OriginalsCollection;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin OriginalsCollection */
class OriginalsCollectionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $admin = $request->is('api/admin/*');

        return [
            'id' => $this->id,
            'slug' => $this->slug,
            'name' => $this->name,
            'tagline' => $this->tagline,
            'cover' => $this->cover_image,
            'position' => $this->position,
            'is_active' => $this->when($admin, $this->is_active),
            'outfits_count' => $this->when(isset($this->outfits_count), fn () => $this->outfits_count),
        ];
    }
}
