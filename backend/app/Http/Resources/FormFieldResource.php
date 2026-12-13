<?php

namespace App\Http\Resources;

use App\Models\FormField;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin FormField */
class FormFieldResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'slug' => $this->slug,
            'label' => $this->label,
            'help_text' => $this->help_text,
            'placeholder' => $this->placeholder,
            'type' => $this->type,
            'step' => $this->step,
            'position' => $this->position,
            'is_required' => $this->is_required,
            'allows_other' => $this->allows_other,
            'is_system' => $this->is_system,
            'maps_to' => $this->maps_to,
            'accept' => $this->accept,
            'options' => FormFieldOptionResource::collection(
                $this->whenLoaded('options')
            ),
        ];
    }
}
