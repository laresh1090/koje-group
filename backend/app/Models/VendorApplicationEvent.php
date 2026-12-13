<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One recorded status change on a vendor application.
 *
 * Append-only: written by VendorApplicationStateMachine inside the same
 * transaction as the change itself, and never edited afterwards. An editable
 * audit trail is not an audit trail.
 */
class VendorApplicationEvent extends Model
{
    public const ACTOR_ADMIN = 'admin';

    public const ACTOR_VENDOR = 'vendor';

    /** The expiry sweep, or a payment webhook. */
    public const ACTOR_SYSTEM = 'system';

    public const ACTOR_TYPES = [
        self::ACTOR_ADMIN,
        self::ACTOR_VENDOR,
        self::ACTOR_SYSTEM,
    ];

    /**
     * Only created_at exists on this table — see the migration.
     */
    public const UPDATED_AT = null;

    protected $fillable = [
        'vendor_application_id',
        'from_status',
        'to_status',
        'actor_id',
        'actor_type',
        'note',
    ];

    protected $attributes = [
        'actor_type' => self::ACTOR_ADMIN,
    ];

    protected function casts(): array
    {
        return [
            'created_at' => 'datetime',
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
     * Null when the system acted, or when the admin's account has since been
     * deleted — which is why actor_type is stored separately.
     *
     * @return BelongsTo<User, $this>
     */
    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_id');
    }
}
