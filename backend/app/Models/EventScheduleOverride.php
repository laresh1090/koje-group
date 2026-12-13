<?php

namespace App\Models;

use App\Models\Concerns\ResolvesFireTime;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Per-event override of a lifecycle touch's schedule. Wins over the global
 * EmailScheduleSetting default when present.
 */
class EventScheduleOverride extends Model
{
    use ResolvesFireTime;

    protected $fillable = [
        'event_id',
        'type',
        'enabled',
        'offset_days',
        'offset_direction',
        'time_of_day',
    ];

    protected function casts(): array
    {
        return [
            'enabled' => 'boolean',
            'offset_days' => 'integer',
        ];
    }

    /**
     * @return BelongsTo<Event, $this>
     */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }
}
