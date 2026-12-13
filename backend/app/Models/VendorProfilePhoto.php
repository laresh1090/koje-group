<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One photo on a vendor profile.
 */
class VendorProfilePhoto extends Model
{
    public const KIND_PRODUCT = 'product';

    public const KIND_BUSINESS = 'business';

    public const KIND_STALL = 'stall';

    public const KINDS = [
        self::KIND_PRODUCT,
        self::KIND_BUSINESS,
        self::KIND_STALL,
    ];

    /** How many photos one profile may hold. Enforced in the request, not the schema. */
    public const MAX_PER_PROFILE = 10;

    protected $fillable = [
        'vendor_profile_id',
        'path',
        'caption',
        'kind',
        'position',
    ];

    protected $attributes = [
        'kind' => self::KIND_PRODUCT,
    ];

    protected function casts(): array
    {
        return [
            'position' => 'integer',
        ];
    }

    /**
     * @return BelongsTo<VendorProfile, $this>
     */
    public function profile(): BelongsTo
    {
        return $this->belongsTo(VendorProfile::class, 'vendor_profile_id');
    }
}
