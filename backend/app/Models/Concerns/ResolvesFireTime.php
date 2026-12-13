<?php

namespace App\Models\Concerns;

use Carbon\CarbonInterface;
use Illuminate\Support\Carbon;

/**
 * Shared timing logic for schedule config rows (global settings + per-event
 * overrides). Given an event's anchor datetime, computes the exact moment the
 * touch should fire from offset_days / offset_direction / time_of_day.
 */
trait ResolvesFireTime
{
    /**
     * The exact datetime this touch should fire for an event with the given
     * start (and optional end) time.
     *
     * "before" offsets anchor on the event start; "after" offsets anchor on the
     * event end (fallback to start when there is no explicit end).
     */
    public function fireTimeFor(CarbonInterface $startsAt, ?CarbonInterface $endsAt = null): Carbon
    {
        $anchor = $this->offset_direction === 'after'
            ? ($endsAt ?: $startsAt)
            : $startsAt;

        $date = Carbon::instance($anchor->copy());

        $date = $this->offset_direction === 'after'
            ? $date->addDays((int) $this->offset_days)
            : $date->subDays((int) $this->offset_days);

        // Apply the configured wall-clock time-of-day.
        [$h, $m, $s] = array_pad(explode(':', (string) $this->time_of_day), 3, 0);

        return $date->setTime((int) $h, (int) $m, (int) $s);
    }

    /**
     * Human summary, e.g. "7 days before at 09:00" or "on the day at 08:00".
     */
    public function scheduleSummary(): string
    {
        $time = substr((string) $this->time_of_day, 0, 5);

        if ((int) $this->offset_days === 0) {
            return $this->offset_direction === 'after'
                ? "on the day the event ends at {$time}"
                : "on the day of the event at {$time}";
        }

        $unit = (int) $this->offset_days === 1 ? 'day' : 'days';

        return "{$this->offset_days} {$unit} {$this->offset_direction} at {$time}";
    }
}
