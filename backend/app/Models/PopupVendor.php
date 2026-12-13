<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphMany;

/**
 * A vendor the team selected for a pop-up market.
 *
 * The payment page lets someone pay only when their brand name AND email match
 * a row here that is still selected. Changing the list takes effect on the
 * very next payment attempt, because nothing is cached.
 */
class PopupVendor extends Model
{
    protected $fillable = [
        'event_id',
        'form_submission_id',
        'brand_name',
        'contact_name',
        'email',
        'phone',
        'fee',
        'is_selected',
        'selected_at',
        'paid_at',
        'amount_paid',
    ];

    protected $attributes = [
        'is_selected' => true,
    ];

    protected function casts(): array
    {
        return [
            'fee' => 'decimal:2',
            'is_selected' => 'boolean',
            'selected_at' => 'datetime',
            'paid_at' => 'datetime',
            'amount_paid' => 'decimal:2',
        ];
    }

    protected static function booted(): void
    {
        static::saving(function (self $vendor) {
            $vendor->brand_name = trim((string) $vendor->brand_name);
            $vendor->brand_key = static::brandKey($vendor->brand_name);
            $vendor->email = mb_strtolower(trim((string) $vendor->email));
        });
    }

    /** The form a brand name is matched in: lowercased, spaces collapsed. */
    public static function brandKey(string $brand): string
    {
        return mb_strtolower(preg_replace('/\s+/u', ' ', trim($brand)));
    }

    /**
     * The selected vendor a payer's brand name and email point at, if any.
     */
    public static function findSelected(Event $event, string $brand, string $email): ?self
    {
        return $event->popupVendors()
            ->where('is_selected', true)
            ->where('brand_key', static::brandKey($brand))
            ->where('email', mb_strtolower(trim($email)))
            ->first();
    }

    /**
     * What this vendor pays: the event's vendor fee, the same for every vendor.
     * A fee set on the vendor itself (from before there was one event-wide
     * fee) is only used when the event has none.
     */
    public function amountDue(): float
    {
        return (float) ($this->event->vendor_fee ?? $this->fee ?? 0);
    }

    /** Whether this vendor has anything to pay. */
    public function feeRequired(): bool
    {
        return $this->amountDue() > 0;
    }

    public function isPaid(): bool
    {
        return $this->paid_at !== null;
    }

    /**
     * @return BelongsTo<Event, $this>
     */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    /**
     * @return BelongsTo<FormSubmission, $this>
     */
    public function submission(): BelongsTo
    {
        return $this->belongsTo(FormSubmission::class, 'form_submission_id');
    }

    public function payments(): MorphMany
    {
        return $this->morphMany(Payment::class, 'payable');
    }
}
