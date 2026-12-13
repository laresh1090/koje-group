<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphTo;
use Illuminate\Support\Str;

/**
 * One attempt to take money, and what came of it.
 *
 * A payment is only real when `status` is success AND `verified_at` is set:
 * the first is what a gateway claims, the second is when we checked. Reading
 * status alone would trust the browser.
 */
class Payment extends Model
{
    public const STATUS_PENDING = 'pending';

    public const STATUS_SUCCESS = 'success';

    public const STATUS_FAILED = 'failed';

    public const STATUS_ABANDONED = 'abandoned';

    public const STATUS_REFUNDED = 'refunded';

    public const STATUSES = [
        self::STATUS_PENDING,
        self::STATUS_SUCCESS,
        self::STATUS_FAILED,
        self::STATUS_ABANDONED,
        self::STATUS_REFUNDED,
    ];

    protected $fillable = [
        'payable_type',
        'payable_id',
        'user_id',
        'email',
        'provider',
        'provider_reference',
        'our_reference',
        'amount',
        'currency',
        'status',
        'channel',
        'paid_at',
        'verified_at',
        'is_manual',
        'recorded_by',
        'raw_payload',
    ];

    protected $attributes = [
        'status' => self::STATUS_PENDING,
        'is_manual' => false,
    ];

    protected function casts(): array
    {
        return [
            'amount' => 'decimal:2',
            'paid_at' => 'datetime',
            'verified_at' => 'datetime',
            'is_manual' => 'boolean',
            'raw_payload' => 'array',
        ];
    }

    protected static function booted(): void
    {
        static::saving(function (self $payment) {
            if ($payment->email) {
                $payment->email = mb_strtolower(trim($payment->email));
            }
        });
    }

    /**
     * Our own reference, minted before the gateway is contacted so a failed
     * network call still leaves something traceable.
     */
    public static function newReference(string $prefix = 'koje'): string
    {
        return $prefix.'_'.Str::lower(Str::random(20));
    }

    public function payable(): MorphTo
    {
        return $this->morphTo();
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @return HasMany<PaymentRefund, $this>
     */
    public function refunds(): HasMany
    {
        return $this->hasMany(PaymentRefund::class);
    }

    /**
     * Whether this payment can be trusted as money actually received.
     *
     * Both halves are required. A `success` that we never verified server-side
     * is only a claim, and a claim is what a forged callback looks like.
     */
    public function isConfirmed(): bool
    {
        return $this->status === self::STATUS_SUCCESS && $this->verified_at !== null;
    }
}
