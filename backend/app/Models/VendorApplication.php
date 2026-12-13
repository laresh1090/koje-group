<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * One business applying to one edition.
 *
 * IMPORTANT: nothing outside VendorApplicationStateMachine may write `status`.
 * Every transition has side effects (fee snapshot, payment deadline, slot
 * accounting, mail) and must leave an audit row behind, and a direct
 * `$application->status = ...` skips all of it. The service is the only writer.
 */
class VendorApplication extends Model
{
    /** Started, not yet sent. Editable by the vendor. */
    public const STATUS_DRAFT = 'draft';

    /** Sent, waiting to be picked up. */
    public const STATUS_SUBMITTED = 'submitted';

    /** Being read by the team. */
    public const STATUS_UNDER_REVIEW = 'under_review';

    /** In, and quoted a fee. */
    public const STATUS_ACCEPTED = 'accepted';

    /** Quoted and waiting on money. */
    public const STATUS_AWAITING_PAYMENT = 'awaiting_payment';

    /** Money verified. */
    public const STATUS_PAID = 'paid';

    /** Paid and finalised — stall assigned, briefed, good to trade. */
    public const STATUS_CONFIRMED = 'confirmed';

    /** Good application, no room. May still be promoted. */
    public const STATUS_WAITLISTED = 'waitlisted';

    /** Not this time. */
    public const STATUS_REJECTED = 'rejected';

    /** Accepted but never paid in time; the slot went back to the pool. */
    public const STATUS_EXPIRED = 'expired';

    /** The vendor pulled out. */
    public const STATUS_WITHDRAWN = 'withdrawn';

    /** We removed them after acceptance. */
    public const STATUS_CANCELLED = 'cancelled';

    public const STATUSES = [
        self::STATUS_DRAFT,
        self::STATUS_SUBMITTED,
        self::STATUS_UNDER_REVIEW,
        self::STATUS_ACCEPTED,
        self::STATUS_AWAITING_PAYMENT,
        self::STATUS_PAID,
        self::STATUS_CONFIRMED,
        self::STATUS_WAITLISTED,
        self::STATUS_REJECTED,
        self::STATUS_EXPIRED,
        self::STATUS_WITHDRAWN,
        self::STATUS_CANCELLED,
    ];

    /**
     * Statuses that occupy one of a stall type's slots.
     *
     * Every capacity question reads this list and only this list. Expired,
     * rejected, withdrawn and cancelled are absent on purpose: that absence is
     * what releases a slot back to the waitlist with no extra bookkeeping.
     */
    public const STATUSES_HOLDING_A_SLOT = [
        self::STATUS_ACCEPTED,
        self::STATUS_AWAITING_PAYMENT,
        self::STATUS_PAID,
        self::STATUS_CONFIRMED,
    ];

    /** Statuses in which the vendor may still change their answers. */
    public const STATUSES_EDITABLE = [
        self::STATUS_DRAFT,
        self::STATUS_SUBMITTED,
    ];

    /** Statuses nothing proceeds from. */
    public const STATUSES_TERMINAL = [
        self::STATUS_REJECTED,
        self::STATUS_EXPIRED,
        self::STATUS_WITHDRAWN,
        self::STATUS_CANCELLED,
    ];

    protected $fillable = [
        'event_id',
        'vendor_profile_id',
        'form_submission_id',
        'requested_stall_type_id',
        'assigned_stall_type_id',
        'fee_amount',
        'fee_currency',
        'fee_override_amount',
        'fee_note',
        'payment_due_at',
        'stall_number',
        'agreement_version',
        'agreement_accepted_at',
        'is_returning',
        'admin_notes',
        'submitted_at',
        'decided_at',
    ];

    /**
     * `status` is deliberately NOT fillable.
     *
     * Leaving it out means a stray update([...'status'...]) from a controller is
     * a silent no-op rather than an unaudited transition. The state machine sets
     * it explicitly.
     */
    protected $attributes = [
        'status' => self::STATUS_DRAFT,
        'is_returning' => false,
    ];

    protected function casts(): array
    {
        return [
            'fee_amount' => 'decimal:2',
            'fee_override_amount' => 'decimal:2',
            'payment_due_at' => 'datetime',
            'agreement_accepted_at' => 'datetime',
            'submitted_at' => 'datetime',
            'decided_at' => 'datetime',
            'is_returning' => 'boolean',
        ];
    }

    /**
     * @return BelongsTo<Event, $this>
     */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    /**
     * @return BelongsTo<VendorProfile, $this>
     */
    public function profile(): BelongsTo
    {
        return $this->belongsTo(VendorProfile::class, 'vendor_profile_id');
    }

    /**
     * @return BelongsTo<FormSubmission, $this>
     */
    public function submission(): BelongsTo
    {
        return $this->belongsTo(FormSubmission::class, 'form_submission_id');
    }

    /**
     * @return BelongsTo<VendorStallType, $this>
     */
    public function requestedStallType(): BelongsTo
    {
        return $this->belongsTo(VendorStallType::class, 'requested_stall_type_id');
    }

    /**
     * @return BelongsTo<VendorStallType, $this>
     */
    public function assignedStallType(): BelongsTo
    {
        return $this->belongsTo(VendorStallType::class, 'assigned_stall_type_id');
    }

    /**
     * The audit trail, oldest first — it reads as a story that way.
     *
     * @return HasMany<VendorApplicationEvent, $this>
     */
    public function transitions(): HasMany
    {
        return $this->hasMany(VendorApplicationEvent::class)->orderBy('created_at');
    }

    /**
     * What this vendor actually owes.
     *
     * ONE accessor, used by the admin quote, the payment init, the receipt and
     * every total. Reading fee_amount directly anywhere else would honour a
     * negotiated rate in one place and ignore it in another.
     */
    public function effectiveFee(): ?string
    {
        return $this->fee_override_amount ?? $this->fee_amount;
    }

    public function isEditable(): bool
    {
        return in_array($this->status, self::STATUSES_EDITABLE, true);
    }

    public function holdsSlot(): bool
    {
        return in_array($this->status, self::STATUSES_HOLDING_A_SLOT, true);
    }

    public function isTerminal(): bool
    {
        return in_array($this->status, self::STATUSES_TERMINAL, true);
    }

    /**
     * Whether the payment window has run out.
     *
     * False when nothing is owed yet — an application with no deadline set is
     * not overdue, it simply has not been quoted.
     */
    public function isPaymentOverdue(): bool
    {
        return $this->payment_due_at?->isPast()
            && in_array($this->status, [self::STATUS_ACCEPTED, self::STATUS_AWAITING_PAYMENT], true);
    }
}
