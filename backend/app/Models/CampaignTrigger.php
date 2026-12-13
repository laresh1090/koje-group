<?php

namespace App\Models;

use App\Models\Concerns\ResolvesFireTime;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A rule that fires a campaign for an audience derived from app state rather
 * than a fixed list. Timing reuses ResolvesFireTime, the same offset/direction/
 * time-of-day vocabulary as the event lifecycle schedule.
 */
class CampaignTrigger extends Model
{
    use ResolvesFireTime;

    /** Everyone registered for an event, offset from the event start. */
    public const TYPE_EVENT_REGISTRATION = 'event_registration';

    /** Subscribers who joined the newsletter, offset from their signup. */
    public const TYPE_NEWSLETTER_SIGNUP = 'newsletter_signup';

    /** Donors, offset from when they gave. This is donor retargeting — and it
     *  needs no user accounts, because the audience is derived from app state. */
    public const TYPE_DONATION = 'donation';

    /** People who applied to volunteer, offset from their application. */
    public const TYPE_VOLUNTEER_SIGNUP = 'volunteer_signup';

    public const TYPES = [
        self::TYPE_EVENT_REGISTRATION,
        self::TYPE_NEWSLETTER_SIGNUP,
        self::TYPE_DONATION,
        self::TYPE_VOLUNTEER_SIGNUP,
    ];

    protected $fillable = [
        'campaign_id',
        'type',
        'event_id',
        'offset_days',
        'offset_direction',
        'time_of_day',
        'enabled',
    ];

    protected function casts(): array
    {
        return [
            'offset_days' => 'integer',
            'enabled' => 'boolean',
        ];
    }

    /**
     * @return BelongsTo<Campaign, $this>
     */
    public function campaign(): BelongsTo
    {
        return $this->belongsTo(Campaign::class);
    }

    /**
     * @return BelongsTo<Event, $this>
     */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    /**
     * @return HasMany<CampaignTriggerFire, $this>
     */
    public function fires(): HasMany
    {
        return $this->hasMany(CampaignTriggerFire::class);
    }

    public function hasFired(string $key): bool
    {
        return $this->fires()->where('fire_key', $key)->exists();
    }
}
