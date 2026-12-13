<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\EssentialsSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** The Koje Essentials "Store settings" page. */
class AdminEssentialsSettingsController extends Controller
{
    public function show(): JsonResponse
    {
        return response()->json(['data' => $this->payload()]);
    }

    public function update(Request $request): JsonResponse
    {
        $data = $request->validate([
            'orders_email' => ['nullable', 'email', 'max:255'],
            'low_stock_threshold' => ['sometimes', 'required', 'integer', 'min:0', 'max:1000'],
            'abandon_after_hours' => ['sometimes', 'required', 'integer', 'min:1', 'max:720'],
        ], [], [
            'low_stock_threshold' => 'low stock alert',
            'abandon_after_hours' => 'hours',
        ]);

        EssentialsSetting::put($data);

        return response()->json(['data' => $this->payload()]);
    }

    private function payload(): array
    {
        return [
            ...EssentialsSetting::values(),
            'low_stock_threshold' => EssentialsSetting::lowStock(),
            'abandon_after_hours' => EssentialsSetting::abandonAfterHours(),

            // Shown under the field so staff know where mail goes when it is blank.
            'orders_email_fallback' => config('mail.admin_address')[0] ?? null,
        ];
    }
}
