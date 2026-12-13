<?php

namespace App\Http\Resources;

use App\Models\OriginalsBulkRequest;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A uniform / bulk request, for the admin console.
 *
 * @mixin OriginalsBulkRequest
 */
class OriginalsBulkRequestResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'reference' => $this->reference,
            'kind' => $this->kind,
            'kind_label' => $this->kindLabel(),
            'status' => $this->status,
            'status_label' => $this->statusLabel(),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),

            'organisation' => $this->organisation,
            'org_type' => $this->org_type,
            'org_type_label' => $this->orgTypeLabel(),
            'contact' => [
                'name' => $this->contact_name,
                'email' => $this->email,
                'phone' => $this->phone,
                'city' => $this->city,
                'contact_by' => $this->contact_by,
                'has_account' => $this->user_id !== null,
            ],

            'items' => $this->items ?? [],
            'quantity' => $this->quantity,
            'sizing_method' => $this->sizing_method,
            'size_breakdown' => $this->size_breakdown ?? [],
            'deadline' => $this->deadline?->toDateString(),
            'budget' => $this->budget,
            'fabric_preference' => $this->fabric_preference,
            'colours' => $this->colours,
            'needs_branding' => $this->needs_branding,
            'notes' => $this->notes,

            'quoted_amount' => $this->quoted_amount !== null ? (float) $this->quoted_amount : null,
            'currency' => $this->currency,
            'admin_notes' => $this->admin_notes,

            'files' => $this->whenLoaded('files', fn () => $this->files->map(fn ($f) => [
                'id' => $f->id,
                'kind' => $f->kind,
                'name' => $f->original_name,
                'mime' => $f->mime,
                'size' => $f->size,
                'url' => $f->signedUrl(),
            ])->values()->all()),
        ];
    }
}
