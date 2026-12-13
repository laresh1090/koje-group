<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A record that one vendor took one file.
 *
 * Append-only, and the single stored fact behind the otherwise fully derived
 * vendor checklist — "have they collected the marketing kit" cannot be inferred
 * from application state.
 */
class VendorResourceDownload extends Model
{
    /** Only downloaded_at exists on this table — see the migration. */
    public const UPDATED_AT = null;

    public const CREATED_AT = 'downloaded_at';

    protected $fillable = [
        'vendor_application_id',
        'event_vendor_resource_id',
    ];

    protected function casts(): array
    {
        return [
            'downloaded_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<VendorApplication, $this>
     */
    public function application(): BelongsTo
    {
        return $this->belongsTo(VendorApplication::class, 'vendor_application_id');
    }

    /**
     * @return BelongsTo<EventVendorResource, $this>
     */
    public function resource(): BelongsTo
    {
        return $this->belongsTo(EventVendorResource::class, 'event_vendor_resource_id');
    }
}
