<?php

namespace App\Models;

use App\Models\Concerns\ResolvesRecurrence;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

class Campaign extends Model
{
    use ResolvesRecurrence;

    public const AUDIENCE_NEWSLETTER = 'newsletter';

    public const AUDIENCE_UPLOADED = 'uploaded';

    /**
     * Everyone who has ever volunteered, regardless of when or for which event.
     *
     * Distinct from the volunteer_signup *trigger*, which mails one day's
     * cohort as a drip. This is the standing list: announce a new event and ask
     * every past volunteer to come back for it.
     */
    public const AUDIENCE_PAST_VOLUNTEERS = 'past_volunteers';

    /** The same standing list, for everyone who has ever donated. */
    public const AUDIENCE_PAST_DONORS = 'past_donors';

    /**
     * Vendor segments.
     *
     * This is what replaces copying eighty people into a WhatsApp group. Each
     * one answers a question an admin actually asks mid-edition: who still owes
     * money, who is confirmed and needs the briefing, who is waiting on a place.
     *
     * Deliberately no "rejected vendors" audience. Mailing people you turned
     * down, as a group, is a thing that should require deliberate effort rather
     * than a dropdown — see docs/plans/vendor-platform/07 (R10).
     */
    public const AUDIENCE_VENDOR_APPLICANTS = 'vendor_applicants';

    public const AUDIENCE_VENDOR_ACCEPTED = 'vendor_accepted';

    /** Accepted but not yet paid — the chase list. */
    public const AUDIENCE_VENDOR_UNPAID = 'vendor_unpaid';

    /** Paid or confirmed: the people actually trading. */
    public const AUDIENCE_VENDOR_CONFIRMED = 'vendor_confirmed';

    public const AUDIENCE_VENDOR_WAITLISTED = 'vendor_waitlisted';

    /** Every business that has ever traded with us, across all editions. */
    public const AUDIENCE_PAST_VENDORS = 'past_vendors';

    /** Audiences built from app state rather than a fixed or uploaded list. */
    public const SUPPORTER_AUDIENCES = [
        self::AUDIENCE_PAST_VOLUNTEERS,
        self::AUDIENCE_PAST_DONORS,
        self::AUDIENCE_VENDOR_APPLICANTS,
        self::AUDIENCE_VENDOR_ACCEPTED,
        self::AUDIENCE_VENDOR_UNPAID,
        self::AUDIENCE_VENDOR_CONFIRMED,
        self::AUDIENCE_VENDOR_WAITLISTED,
        self::AUDIENCE_PAST_VENDORS,
    ];

    /**
     * Vendor audiences that are meaningless without an event.
     *
     * "Unpaid vendors" across every edition anyone ever ran is not a list a
     * human means to send to. PAST_VENDORS is absent on purpose — spanning
     * editions is the whole point of that one.
     */
    public const EVENT_SCOPED_AUDIENCES = [
        self::AUDIENCE_VENDOR_APPLICANTS,
        self::AUDIENCE_VENDOR_ACCEPTED,
        self::AUDIENCE_VENDOR_UNPAID,
        self::AUDIENCE_VENDOR_CONFIRMED,
        self::AUDIENCE_VENDOR_WAITLISTED,
    ];

    public const STATUS_DRAFT = 'draft';

    public const STATUS_SCHEDULED = 'scheduled';

    public const STATUS_QUEUED = 'queued';

    public const STATUS_SENDING = 'sending';

    public const STATUS_SENT = 'sent';

    public const STATUS_FAILED = 'failed';

    protected $fillable = [
        'subject',
        'body',
        'audience',
        // Scopes the vendor audiences to one edition. Null for every other
        // audience, where it has no meaning.
        'event_id',
        'status',
        'scheduled_at',
        'recurrence',
        'recurrence_time',
        'recurrence_weekday',
        'recurrence_day_of_month',
        'recurrence_ends_at',
        'max_runs',
        'runs_count',
        'is_paused',
        'recipient_count',
        'sent_count',
        'failed_count',
        'sent_at',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'scheduled_at' => 'datetime',
            'recurrence_ends_at' => 'datetime',
            'sent_at' => 'datetime',
            'recurrence_weekday' => 'integer',
            'recurrence_day_of_month' => 'integer',
            'max_runs' => 'integer',
            'runs_count' => 'integer',
            'is_paused' => 'boolean',
            'recipient_count' => 'integer',
            'sent_count' => 'integer',
            'failed_count' => 'integer',
        ];
    }

    /**
     * @return HasMany<CampaignRecipient, $this>
     */
    public function recipients(): HasMany
    {
        return $this->hasMany(CampaignRecipient::class);
    }

    /**
     * @return HasMany<CampaignRun, $this>
     */
    public function runs(): HasMany
    {
        return $this->hasMany(CampaignRun::class);
    }

    /**
     * @return HasMany<CampaignTrigger, $this>
     */
    public function triggers(): HasMany
    {
        return $this->hasMany(CampaignTrigger::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function isSendable(): bool
    {
        return in_array($this->status, [self::STATUS_DRAFT, self::STATUS_SCHEDULED, self::STATUS_FAILED], true)
            && $this->recipient_count > 0;
    }

    /**
     * Draft and scheduled campaigns have not gone out yet, so their content and
     * recipient list may still change. Once queued, they are frozen.
     *
     * A recurring campaign stays editable between cycles: it returns to
     * "scheduled" after each send, and edits apply to subsequent occurrences.
     */
    public function isEditable(): bool
    {
        return in_array($this->status, [self::STATUS_DRAFT, self::STATUS_SCHEDULED], true);
    }

    /**
     * Has this recurring campaign hit a stop condition? Checked after a run so a
     * finished series settles on "sent" instead of scheduling a next occurrence.
     */
    public function recurrenceExhausted(): bool
    {
        if (! $this->isRecurring()) {
            return true;
        }

        if ($this->max_runs !== null && $this->runs_count >= $this->max_runs) {
            return true;
        }

        return $this->recurrence_ends_at !== null
            && now()->greaterThanOrEqualTo($this->recurrence_ends_at);
    }

    public function isScheduled(): bool
    {
        return $this->status === self::STATUS_SCHEDULED && $this->scheduled_at !== null;
    }

    /**
     * Scheduled campaigns whose send time has arrived. Ordered oldest-first so a
     * backlog (worker downtime) drains in the order it was scheduled.
     *
     * @param  Builder<Campaign>  $query
     * @return Builder<Campaign>
     */
    public function scopeDue(Builder $query, ?Carbon $now = null): Builder
    {
        return $query->where('status', self::STATUS_SCHEDULED)
            ->where('is_paused', false)
            ->whereNotNull('scheduled_at')
            ->where('scheduled_at', '<=', $now ?? now())
            ->orderBy('scheduled_at');
    }
}
