<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\EmailScheduleSetting;
use App\Services\ScheduleResolver;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Manages the GLOBAL default lifecycle-email schedule (one config per touch).
 */
class EmailScheduleSettingController extends Controller
{
    public function index(): JsonResponse
    {
        // Preserve canonical touch order.
        $byType = EmailScheduleSetting::all()->keyBy('type');
        $ordered = collect(ScheduleResolver::TYPES)
            ->map(fn ($type) => $byType->get($type))
            ->filter()
            ->values();

        return response()->json(['data' => $ordered]);
    }

    /**
     * Bulk-update all touch settings in one call.
     */
    public function update(Request $request): JsonResponse
    {
        $data = $request->validate([
            'settings' => ['required', 'array', 'min:1'],
            'settings.*.type' => ['required', Rule::in(ScheduleResolver::TYPES)],
            'settings.*.enabled' => ['required', 'boolean'],
            'settings.*.offset_days' => ['required', 'integer', 'min:0', 'max:365'],
            'settings.*.offset_direction' => ['required', 'in:before,after'],
            'settings.*.time_of_day' => ['required', 'date_format:H:i'],
        ]);

        foreach ($data['settings'] as $row) {
            EmailScheduleSetting::updateOrCreate(
                ['type' => $row['type']],
                [
                    'enabled' => $row['enabled'],
                    'offset_days' => $row['offset_days'],
                    'offset_direction' => $row['offset_direction'],
                    'time_of_day' => $row['time_of_day'].':00',
                ]
            );
        }

        return $this->index();
    }
}
