<?php

namespace App\Http\Resources;

use App\Models\OriginalsMeasurementField;
use App\Models\OriginalsOrder;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * An order, for the admin console.
 *
 * Measurements come back labelled (from the CURRENT field labels, falling back
 * to the stored key for a field since deleted), so the admin reads "Chest /
 * Bust: 102 cm" rather than raw keys.
 *
 * @mixin OriginalsOrder
 */
class OriginalsOrderResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $labels = OriginalsMeasurementField::pluck('label', 'key');

        return [
            'id' => $this->id,
            'reference' => $this->reference,
            'status' => $this->status,
            'status_label' => $this->statusLabel(),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),

            'outfit' => [
                'slug' => $this->outfit?->slug,
                'name' => $this->outfit_name,
                'image' => $this->outfit?->images()->value('path'),
            ],
            'fabric' => [
                'name' => $this->fabric_name,
                'price' => (float) $this->fabric_price,
                'currency' => $this->currency,
            ],

            'customer' => [
                'name' => $this->name,
                'email' => $this->email,
                'phone' => $this->phone,
                'city' => $this->city,
                'contact_by' => $this->contact_by,
                'has_account' => $this->user_id !== null,
            ],

            'needed_by' => $this->needed_by?->toDateString(),
            'notes' => $this->notes,

            'measurement_method' => $this->measurement_method,
            'unit' => $this->unit,
            'measurements' => collect($this->measurements ?? [])
                ->map(fn ($value, $key) => ['key' => $key, 'label' => $labels[$key] ?? $key, 'value' => $value])
                ->values(),
            'custom_measurements' => $this->custom_measurements ?? [],
            'pasted_measurements' => $this->pasted_measurements,
            'fitting_type' => $this->fitting_type,
            'fitting_date' => $this->fitting_date?->toDateString(),
            'files' => $this->whenLoaded('files', fn () => $this->files->map(fn ($f) => [
                'id' => $f->id,
                'name' => $f->original_name,
                'mime' => $f->mime,
                'size' => $f->size,
                'url' => $f->signedUrl(),
            ])),

            'admin_notes' => $this->admin_notes,
        ];
    }
}
