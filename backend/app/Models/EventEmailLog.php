<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class EventEmailLog extends Model
{
    // Lifecycle email types (also see App\Mail\EventLifecycleEmail).
    public const TYPE_REMINDER_WEEK = 'reminder_week';

    public const TYPE_REMINDER_DAY = 'reminder_day';

    public const TYPE_DAY_OF = 'day_of';

    public const TYPE_THANK_YOU = 'thank_you';

    protected $fillable = [
        'event_registration_id',
        'type',
        'sent_at',
    ];

    protected function casts(): array
    {
        return [
            'sent_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<EventRegistration, $this>
     */
    public function registration(): BelongsTo
    {
        return $this->belongsTo(EventRegistration::class, 'event_registration_id');
    }
}
