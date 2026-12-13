<?php

namespace App\Services;

use App\Models\EmailScheduleSetting;
use App\Models\Event;
use App\Models\EventEmailLog;
use App\Models\EventScheduleOverride;
use Illuminate\Support\Collection;

/**
 * Resolves the effective lifecycle-email schedule for an event: a per-event
 * override wins over the global default for each touch type. The resolved value
 * is always an EmailScheduleSetting-shaped object exposing fireTimeFor().
 */
class ScheduleResolver
{
    /** All lifecycle touch types, in send order. */
    public const TYPES = [
        EventEmailLog::TYPE_REMINDER_WEEK,
        EventEmailLog::TYPE_REMINDER_DAY,
        EventEmailLog::TYPE_DAY_OF,
        EventEmailLog::TYPE_THANK_YOU,
    ];

    /**
     * Effective config for every touch type of an event, keyed by type.
     *
     * @param  Collection<string, EmailScheduleSetting>|null  $defaults
     * @return array<string, EmailScheduleSetting|EventScheduleOverride>
     */
    public function forEvent(Event $event, ?Collection $defaults = null): array
    {
        // Callers resolving many events pass defaults() in once instead of
        // re-reading the settings table per event.
        $defaults ??= $this->defaults();
        $overrides = $event->relationLoaded('scheduleOverrides')
            ? $event->scheduleOverrides->keyBy('type')
            : $event->scheduleOverrides()->get()->keyBy('type');

        $resolved = [];
        foreach (self::TYPES as $type) {
            $resolved[$type] = $overrides->get($type) ?? $defaults->get($type) ?? $this->fallback($type);
        }

        return $resolved;
    }

    /**
     * Global defaults keyed by type (self-healing if a row is missing).
     *
     * @return Collection<string, EmailScheduleSetting>
     */
    public function defaults(): Collection
    {
        return EmailScheduleSetting::all()->keyBy('type');
    }

    /**
     * Hard fallback if neither an override nor a stored default exists.
     */
    private function fallback(string $type): EmailScheduleSetting
    {
        $map = [
            EventEmailLog::TYPE_REMINDER_WEEK => ['offset_days' => 7, 'offset_direction' => 'before', 'time_of_day' => '09:00:00'],
            EventEmailLog::TYPE_REMINDER_DAY => ['offset_days' => 1, 'offset_direction' => 'before', 'time_of_day' => '09:00:00'],
            EventEmailLog::TYPE_DAY_OF => ['offset_days' => 0, 'offset_direction' => 'before', 'time_of_day' => '08:00:00'],
            EventEmailLog::TYPE_THANK_YOU => ['offset_days' => 1, 'offset_direction' => 'after', 'time_of_day' => '10:00:00'],
        ];

        return new EmailScheduleSetting(array_merge(
            ['type' => $type, 'enabled' => true],
            $map[$type] ?? ['offset_days' => 0, 'offset_direction' => 'before', 'time_of_day' => '09:00:00'],
        ));
    }
}
