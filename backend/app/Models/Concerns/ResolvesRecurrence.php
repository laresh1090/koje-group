<?php

namespace App\Models\Concerns;

use Illuminate\Support\Carbon;

/**
 * Computes the next occurrence of a campaign's cadence.
 *
 * Times are wall-clock, matching ResolvesFireTime: "weekly on Monday at 09:00"
 * means 09:00 local, not a fixed instant. The next occurrence is always strictly
 * after the given moment, so calling this after claiming a run cannot return the
 * occurrence just sent.
 */
trait ResolvesRecurrence
{
    public const RECURRENCE_NONE = 'none';

    public const RECURRENCE_DAILY = 'daily';

    public const RECURRENCE_WEEKLY = 'weekly';

    public const RECURRENCE_MONTHLY = 'monthly';

    public const RECURRENCES = [
        self::RECURRENCE_NONE,
        self::RECURRENCE_DAILY,
        self::RECURRENCE_WEEKLY,
        self::RECURRENCE_MONTHLY,
    ];

    public function isRecurring(): bool
    {
        return $this->recurrence !== self::RECURRENCE_NONE;
    }

    /**
     * The next time this campaign should send after $after, or null when it is
     * not recurring or has reached a stop condition.
     */
    public function nextOccurrenceAfter(?Carbon $after = null): ?Carbon
    {
        if (! $this->isRecurring()) {
            return null;
        }

        $after = $after ? $after->copy() : now();

        if ($this->recurrence_ends_at && $after->greaterThanOrEqualTo($this->recurrence_ends_at)) {
            return null;
        }

        if ($this->max_runs !== null && $this->runs_count >= $this->max_runs) {
            return null;
        }

        [$h, $m, $s] = array_pad(
            explode(':', (string) ($this->recurrence_time ?: '09:00:00')),
            3,
            0
        );

        $next = match ($this->recurrence) {
            self::RECURRENCE_DAILY => $this->nextDaily($after, (int) $h, (int) $m, (int) $s),
            self::RECURRENCE_WEEKLY => $this->nextWeekly($after, (int) $h, (int) $m, (int) $s),
            self::RECURRENCE_MONTHLY => $this->nextMonthly($after, (int) $h, (int) $m, (int) $s),
            default => null,
        };

        if ($next === null) {
            return null;
        }

        // Respect the end date: an occurrence past it is not scheduled.
        if ($this->recurrence_ends_at && $next->greaterThan($this->recurrence_ends_at)) {
            return null;
        }

        return $next;
    }

    private function nextDaily(Carbon $after, int $h, int $m, int $s): Carbon
    {
        $candidate = $after->copy()->setTime($h, $m, $s);

        return $candidate->greaterThan($after) ? $candidate : $candidate->addDay();
    }

    private function nextWeekly(Carbon $after, int $h, int $m, int $s): Carbon
    {
        $weekday = (int) ($this->recurrence_weekday ?? $after->dayOfWeek);

        $candidate = $after->copy()->setTime($h, $m, $s);
        // Walk forward to the target weekday (0-6, Sun-Sat).
        while ($candidate->dayOfWeek !== $weekday || $candidate->lessThanOrEqualTo($after)) {
            $candidate->addDay()->setTime($h, $m, $s);
        }

        return $candidate;
    }

    private function nextMonthly(Carbon $after, int $h, int $m, int $s): Carbon
    {
        // Capped at 28 so every month has the day — avoids the Feb-30 problem
        // and the silent month-skipping that Carbon's overflow would cause.
        $day = min((int) ($this->recurrence_day_of_month ?: 1), 28);

        $candidate = $after->copy()->startOfMonth()->addDays($day - 1)->setTime($h, $m, $s);

        if ($candidate->lessThanOrEqualTo($after)) {
            $candidate = $after->copy()->startOfMonth()->addMonth()
                ->addDays($day - 1)->setTime($h, $m, $s);
        }

        return $candidate;
    }

    /**
     * Human summary for the admin UI, e.g. "Weekly on Monday at 09:00".
     */
    public function recurrenceSummary(): string
    {
        if (! $this->isRecurring()) {
            return 'One-off';
        }

        $time = substr((string) ($this->recurrence_time ?: '09:00:00'), 0, 5);

        return match ($this->recurrence) {
            self::RECURRENCE_DAILY => "Daily at {$time}",
            self::RECURRENCE_WEEKLY => 'Weekly on '.
                Carbon::getDays()[(int) ($this->recurrence_weekday ?? 1)]." at {$time}",
            self::RECURRENCE_MONTHLY => 'Monthly on day '.
                min((int) ($this->recurrence_day_of_month ?: 1), 28)." at {$time}",
            default => 'One-off',
        };
    }
}
