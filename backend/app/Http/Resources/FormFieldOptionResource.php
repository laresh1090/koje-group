<?php

namespace App\Http\Resources;

use App\Models\FormFieldOption;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin FormFieldOption */
class FormFieldOptionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'value' => $this->value,
            'label' => $this->label,
            'position' => $this->position,
            'is_active' => $this->is_active,
        ];
    }
}
