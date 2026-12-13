<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

/**
 * A bespoke outfit order. Payment and delivery happen offline; the team moves
 * the order through STATUSES by hand.
 */
class OriginalsOrder extends Model
{
    public const STATUS_RECEIVED = 'received';

    /** The order of the workflow, and the labels the admin sees. */
    public const STATUSES = [
        'received' => 'Received',
        'reviewing' => 'Checking measurements',
        'awaiting_payment' => 'Awaiting payment',
        'in_production' => 'In production',
        'ready' => 'Ready',
        'completed' => 'Completed',
        'cancelled' => 'Cancelled',
    ];

    public const METHODS = ['enter', 'upload', 'fitting'];

    protected $fillable = [
        'reference',
        'user_id',
        'originals_outfit_id',
        'originals_fabric_id',
        'outfit_name',
        'fabric_name',
        'fabric_price',
        'currency',
        'name',
        'email',
        'phone',
        'city',
        'contact_by',
        'needed_by',
        'notes',
        'measurement_method',
        'unit',
        'measurements',
        'custom_measurements',
        'pasted_measurements',
        'fitting_type',
        'fitting_date',
        'status',
        'admin_notes',
    ];

    protected $attributes = ['status' => self::STATUS_RECEIVED, 'currency' => 'NGN'];

    protected function casts(): array
    {
        return [
            'fabric_price' => 'decimal:2',
            'needed_by' => 'date',
            'fitting_date' => 'date',
            'measurements' => 'array',
            'custom_measurements' => 'array',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (self $order) {
            $order->reference ??= static::newReference();
        });
    }

    /** "KO-" plus six unambiguous characters (no 0/O, 1/I). */
    public static function newReference(): string
    {
        $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

        do {
            $ref = 'KO-';
            for ($i = 0; $i < 6; $i++) {
                $ref .= $alphabet[random_int(0, strlen($alphabet) - 1)];
            }
        } while (static::where('reference', $ref)->exists());

        return $ref;
    }

    public function getRouteKeyName(): string
    {
        return 'reference';
    }

    public function statusLabel(): string
    {
        return self::STATUSES[$this->status] ?? Str::headline($this->status);
    }

    /** @return BelongsTo<OriginalsOutfit, $this> */
    public function outfit(): BelongsTo
    {
        return $this->belongsTo(OriginalsOutfit::class, 'originals_outfit_id');
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return HasMany<OriginalsOrderFile, $this> */
    public function files(): HasMany
    {
        return $this->hasMany(OriginalsOrderFile::class);
    }
}
