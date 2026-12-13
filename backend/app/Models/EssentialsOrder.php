<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphMany;

/**
 * A Koje Essentials order. Addressed by its KE- reference in every URL.
 *
 * Status flow:
 *   pending_payment → paid → packed → shipped → delivered   (delivery)
 *                              └→ ready   → collected         (pickup)
 *   unpaid → cancelled (after 24h)        paid+ → refunded (by staff)
 */
class EssentialsOrder extends Model
{
    public const STATUS_PENDING = 'pending_payment';

    public const STATUS_PAID = 'paid';

    public const STATUS_CANCELLED = 'cancelled';

    public const STATUSES = [
        'pending_payment' => 'Waiting for payment',
        'paid' => 'Paid',
        'packed' => 'Packed',
        'shipped' => 'On its way',
        'ready' => 'Ready to collect',
        'delivered' => 'Delivered',
        'collected' => 'Collected',
        'cancelled' => 'Cancelled',
        'refunded' => 'Refunded',
    ];

    /**
     * Where staff can move an order from each status. One step back is
     * allowed to undo a slip; emails never go twice (see emails_sent).
     * Delivery-only and pickup-only steps are filtered by nextStatuses().
     */
    public const NEXT = [
        'pending_payment' => ['cancelled'],
        'paid' => ['packed', 'cancelled', 'refunded'],
        'packed' => ['shipped', 'ready', 'paid', 'cancelled', 'refunded'],
        'shipped' => ['delivered', 'packed', 'refunded'],
        'ready' => ['collected', 'packed', 'cancelled', 'refunded'],
        'delivered' => ['refunded'],
        'collected' => ['refunded'],
        'cancelled' => [],
        'refunded' => [],
    ];

    private const DELIVERY_ONLY = ['shipped', 'delivered'];

    private const PICKUP_ONLY = ['ready', 'collected'];

    public const METHODS = ['delivery', 'pickup'];

    protected $fillable = [
        'reference', 'user_id', 'name', 'email', 'phone',
        'method', 'essentials_delivery_zone_id', 'essentials_pickup_point_id', 'place_name', 'place_detail',
        'address', 'city', 'state', 'landmark', 'notes',
        'subtotal', 'delivery_fee', 'essentials_discount_id', 'discount_code', 'discount', 'total', 'currency',
        'status', 'needs_attention', 'attention_note', 'admin_notes', 'emails_sent',
        'paid_at', 'packed_at', 'dispatched_at', 'completed_at', 'cancelled_at', 'refunded_at',
    ];

    protected $attributes = [
        'status' => self::STATUS_PENDING,
        'currency' => 'NGN',
        'discount' => 0,
        'needs_attention' => false,
    ];

    protected function casts(): array
    {
        return [
            'subtotal' => 'decimal:2',
            'delivery_fee' => 'decimal:2',
            'discount' => 'decimal:2',
            'total' => 'decimal:2',
            'needs_attention' => 'boolean',
            'emails_sent' => 'array',
            'paid_at' => 'datetime',
            'packed_at' => 'datetime',
            'dispatched_at' => 'datetime',
            'completed_at' => 'datetime',
            'cancelled_at' => 'datetime',
            'refunded_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (self $order) {
            $order->reference ??= static::newReference();
        });

        static::saving(function (self $order) {
            $order->email = mb_strtolower(trim((string) $order->email));
        });
    }

    /** "KE-" plus six unambiguous characters (no 0/O, 1/I). */
    public static function newReference(): string
    {
        $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

        do {
            $ref = 'KE-';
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

    /** @return HasMany<EssentialsOrderItem, $this> */
    public function items(): HasMany
    {
        return $this->hasMany(EssentialsOrderItem::class)->orderBy('id');
    }

    /** @return HasMany<EssentialsOrderEvent, $this> */
    public function events(): HasMany
    {
        return $this->hasMany(EssentialsOrderEvent::class)->orderBy('id');
    }

    /** @return MorphMany<Payment, $this> */
    public function payments(): MorphMany
    {
        return $this->morphMany(Payment::class, 'payable');
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function isPaid(): bool
    {
        return $this->paid_at !== null;
    }

    /** @return list<string> statuses staff may move this order to now. */
    public function nextStatuses(): array
    {
        $skip = $this->method === 'pickup' ? self::DELIVERY_ONLY : self::PICKUP_ONLY;

        return array_values(array_diff(self::NEXT[$this->status] ?? [], $skip));
    }

    /** The public page for this store, for links in emails. */
    public static function storeUrl(string $path = ''): string
    {
        return rtrim((string) config('app.frontend_url'), '/').'/koje-essentials'.$path;
    }

    /** Write a history row. */
    public function logStatus(?string $from, string $to, ?string $note = null, ?int $userId = null): void
    {
        $this->events()->create([
            'from_status' => $from,
            'to_status' => $to,
            'note' => $note,
            'user_id' => $userId,
        ]);
    }
}
