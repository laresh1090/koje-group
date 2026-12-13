<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A donation pledged towards an event.
 *
 * "Pledged" is literal: there is no payment gateway, so pledged_amount is what
 * the donor typed, not a verified payment. Only a row moved to STATUS_CONFIRMED
 * by an admin represents money actually seen. Never total pledges as revenue,
 * and never total across currencies — group by currency instead.
 */
class EventDonation extends Model
{
    /** Donor says they have sent it; nobody has checked. */
    public const STATUS_PLEDGED = 'pledged';

    /** An admin has confirmed the transfer landed. */
    public const STATUS_CONFIRMED = 'confirmed';

    /** Did not materialise, or was entered in error. */
    public const STATUS_VOID = 'void';

    public const STATUSES = [
        self::STATUS_PLEDGED,
        self::STATUS_CONFIRMED,
        self::STATUS_VOID,
    ];

    protected $fillable = [
        'event_id',
        'user_id',
        'name',
        'email',
        'phone',
        'pledged_amount',
        'currency',
        'donation_account_id',
        'reference',
        'message',
        'status',
        // Claim flags for the scheduled follow-ups. The commands write these via
        // a guarded query-builder update (which bypasses $fillable), but they are
        // listed so seeding and tests can set them directly rather than being
        // silently dropped by create().
        'questionnaire_invited_at',
        'account_invited_at',
    ];

    protected function casts(): array
    {
        return [
            'pledged_amount' => 'decimal:2',
            'questionnaire_invited_at' => 'datetime',
            'account_invited_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        // email is the key that links a donor's records together across tables
        // and lets a later account claim back-fill them. Normalising on write
        // keeps that join reliable.
        static::saving(function (EventDonation $donation) {
            if (filled($donation->email)) {
                $donation->email = mb_strtolower(trim($donation->email));
            }
        });
    }

    /**
     * @return BelongsTo<Event, $this>
     */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @return BelongsTo<DonationAccount, $this>
     */
    public function account(): BelongsTo
    {
        return $this->belongsTo(DonationAccount::class, 'donation_account_id');
    }
}
