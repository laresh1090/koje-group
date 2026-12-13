<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Services\ScheduleResolver;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Manages the PER-EVENT lifecycle schedule overrides. Each touch is either
 * "default" (falls back to the global setting) or "override" (event-specific).
 */
class EventScheduleController extends Controller
{
    public function show(Event $event, ScheduleResolver $resolver): JsonResponse
    {
        $overrides = $event->scheduleOverrides()->get()->keyBy('type');
        $resolved = $resolver->forEvent($event->load('scheduleOverrides'));

        $data = collect(ScheduleResolver::TYPES)->map(function ($type) use ($overrides, $resolved, $event) {
            $cfg = $resolved[$type];
            $isOverride = $overrides->has($type);

            return [
                'type' => $type,
                'is_override' => $isOverride,
                'enabled' => (bool) $cfg->enabled,
                'offset_days' => (int) $cfg->offset_days,
                'offset_direction' => $cfg->offset_direction,
                'time_of_day' => substr((string) $cfg->time_of_day, 0, 5),
                'summary' => $cfg->scheduleSummary(),
                'fires_at' => $event->starts_at
                    ? $cfg->fireTimeFor($event->starts_at, $event->ends_at)->format('Y-m-d\TH:i:s')
                    : null,
            ];
        })->values();

        return response()->json(['data' => $data]);
    }

    /**
     * Upsert per-event overrides. Each entry with use_override=false clears the
     * override (reverting that touch to the global default).
     */
    public function update(Request $request, Event $event, ScheduleResolver $resolver): JsonResponse
    {
        $data = $request->validate([
            'overrides' => ['required', 'array'],
            'overrides.*.type' => ['required', Rule::in(ScheduleResolver::TYPES)],
            'overrides.*.use_override' => ['required', 'boolean'],
            'overrides.*.enabled' => ['required_if:overrides.*.use_override,true', 'boolean'],
            'overrides.*.offset_days' => ['required_if:overrides.*.use_override,true', 'integer', 'min:0', 'max:365'],
            'overrides.*.offset_direction' => ['required_if:overrides.*.use_override,true', 'in:before,after'],
            'overrides.*.time_of_day' => ['required_if:overrides.*.use_override,true', 'date_format:H:i'],
        ]);

        foreach ($data['overrides'] as $row) {
            if ($row['use_override']) {
                $event->scheduleOverrides()->updateOrCreate(
                    ['type' => $row['type']],
                    [
                        'enabled' => $row['enabled'],
                        'offset_days' => $row['offset_days'],
                        'offset_direction' => $row['offset_direction'],
                        'time_of_day' => $row['time_of_day'].':00',
                    ]
                );
            } else {
                $event->scheduleOverrides()->where('type', $row['type'])->delete();
            }
        }

        return $this->show($event->fresh(), $resolver);
    }
}
