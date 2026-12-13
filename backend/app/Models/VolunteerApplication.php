<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Someone offering to volunteer, either for one event or in general.
 *
 * A null event_id means general volunteering. Like donations, this is a contact
 * record keyed by email rather than a user account — see the supporters plan.
 */
class VolunteerApplication extends Model
{
    public const STATUS_PENDING = 'pending';

    public const STATUS_ACCEPTED = 'accepted';

    public const STATUS_DECLINED = 'declined';

    public const STATUSES = [
        self::STATUS_PENDING,
        self::STATUS_ACCEPTED,
        self::STATUS_DECLINED,
    ];

    protected $fillable = [
        'event_id',
        'user_id',
        'name',
        'email',
        'phone',
        'availability',
        'skills',
        'motivation',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'skills' => 'array',
        ];
    }

    protected static function booted(): void
    {
        static::saving(function (VolunteerApplication $application) {
            if (filled($application->email)) {
                $application->email = mb_strtolower(trim($application->email));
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
}
