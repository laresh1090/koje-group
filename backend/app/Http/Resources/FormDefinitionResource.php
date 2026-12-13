<?php

namespace App\Http\Resources;

use App\Models\FormDefinition;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin FormDefinition */
class FormDefinitionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'key' => $this->key,
            // Set on an event's own copy of a registration/vendor form.
            'base_key' => $this->base_key,
            'event' => $this->event_id ? [
                'id' => $this->event_id,
                'slug' => $this->event?->slug,
                'title' => $this->event?->title,
            ] : null,
            'title' => $this->title,
            'description' => $this->description,
            'success_title' => $this->success_title,
            'success_body' => $this->success_body,
            'fields' => FormFieldResource::collection(
                $this->whenLoaded('orderedFields')
            ),
        ];
    }
}
