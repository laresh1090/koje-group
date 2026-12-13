<?php

namespace App\Http\Resources;

use App\Models\OriginalsMeasurementField;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin OriginalsMeasurementField */
class OriginalsMeasurementFieldResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'key' => $this->key,
            'label' => $this->label,
            'group' => $this->group,
            'how_to' => $this->how_to,
            'applies_to' => $this->applies_to ?? [],
            'position' => $this->position,
            'is_active' => $this->when($request->is('api/admin/*'), $this->is_active),
        ];
    }
}
