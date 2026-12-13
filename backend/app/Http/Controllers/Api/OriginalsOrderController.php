<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\OriginalsOrderReceived;
use App\Models\OriginalsMeasurementField;
use App\Models\OriginalsOrder;
use App\Models\OriginalsOrderFile;
use App\Models\OriginalsOutfit;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Placing a bespoke order. Guests and signed-in customers alike.
 *
 * No payment is taken: the order is a request the team reviews, then contacts
 * the customer about price, payment and delivery.
 */
class OriginalsOrderController extends Controller
{
    public const MAX_FILES = 5;

    public const MAX_FILE_KB = 10240;

    public function store(Request $request, OriginalsOutfit $outfit): JsonResponse
    {
        $outfit->load('collection');
        abort_unless($outfit->isVisible(), 404);

        // A signed-in customer does not have to retype who they are. The route
        // is public, so the token is read from the sanctum guard explicitly.
        $user = $request->user('sanctum');
        if ($user) {
            $request->mergeIfMissing(['name' => $user->name, 'email' => $user->email]);
        }

        $data = $request->validate([
            'fabric_id' => ['required', 'integer', Rule::exists('originals_fabrics', 'id')
                ->where('originals_outfit_id', $outfit->id)->where('is_active', true)],
            'needed_by' => ['nullable', 'date', 'after_or_equal:today'],
            'notes' => ['nullable', 'string', 'max:2000'],

            'measurement_method' => ['required', Rule::in(OriginalsOrder::METHODS)],

            'unit' => ['required_if:measurement_method,enter', 'nullable', Rule::in(['cm', 'in'])],
            'measurements' => ['nullable', 'array'],
            'measurements.*' => ['nullable', 'numeric', 'gt:0', 'max:1000'],
            'custom_measurements' => ['nullable', 'array', 'max:20'],
            'custom_measurements.*.name' => ['required', 'string', 'max:60'],
            'custom_measurements.*.value' => ['required', 'numeric', 'gt:0', 'max:1000'],

            'pasted_measurements' => ['nullable', 'string', 'max:5000'],
            'files' => ['nullable', 'array', 'max:'.self::MAX_FILES],
            'files.*' => ['file', 'mimes:jpg,jpeg,png,webp,heic,pdf', 'max:'.self::MAX_FILE_KB],

            'fitting_type' => ['required_if:measurement_method,fitting', 'nullable', Rule::in(['in-person', 'video'])],
            'fitting_date' => ['required_if:measurement_method,fitting', 'nullable', 'date', 'after_or_equal:today'],

            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255'],
            'phone' => ['required', 'string', 'min:7', 'max:40'],
            'city' => ['nullable', 'string', 'max:120'],
            'contact_by' => ['nullable', Rule::in(['whatsapp', 'call', 'email'])],
        ]);

        $method = $data['measurement_method'];
        $measurements = $method === 'enter' ? $this->checkMeasurements($outfit, $data['measurements'] ?? []) : null;

        if ($method === 'upload' && blank($data['pasted_measurements'] ?? null) && ! $request->hasFile('files')) {
            throw ValidationException::withMessages([
                'pasted_measurements' => ['Paste your measurements or upload at least one file.'],
            ]);
        }

        $fabric = $outfit->activeFabrics()->findOrFail($data['fabric_id']);

        $order = DB::transaction(function () use ($request, $data, $outfit, $fabric, $method, $measurements, $user) {
            $order = OriginalsOrder::create([
                'user_id' => $user?->id,
                'originals_outfit_id' => $outfit->id,
                'originals_fabric_id' => $fabric->id,
                'outfit_name' => $outfit->name,
                'fabric_name' => $fabric->name,
                'fabric_price' => $fabric->price,
                'currency' => $fabric->currency,
                'name' => $data['name'],
                'email' => $data['email'],
                'phone' => $data['phone'],
                'city' => $data['city'] ?? null,
                'contact_by' => $data['contact_by'] ?? 'whatsapp',
                'needed_by' => $data['needed_by'] ?? null,
                'notes' => $data['notes'] ?? null,
                'measurement_method' => $method,
                // Only what belongs to the chosen method is kept, so an order
                // never carries half-filled data from a tab the customer left.
                'unit' => $method === 'enter' ? $data['unit'] : null,
                'measurements' => $measurements,
                'custom_measurements' => $method === 'enter' ? array_values($data['custom_measurements'] ?? []) : null,
                'pasted_measurements' => $method === 'upload' ? ($data['pasted_measurements'] ?? null) : null,
                'fitting_type' => $method === 'fitting' ? $data['fitting_type'] : null,
                'fitting_date' => $method === 'fitting' ? $data['fitting_date'] : null,
            ]);

            if ($method === 'upload') {
                foreach ($request->file('files', []) as $file) {
                    $order->files()->create([
                        'path' => $file->store('originals-orders/'.now()->format('Y/m'), OriginalsOrderFile::DISK),
                        'original_name' => Str::limit($file->getClientOriginalName(), 200, ''),
                        'mime' => $file->getMimeType(),
                        'size' => $file->getSize(),
                    ]);
                }
            }

            return $order;
        });

        Mail::to($order->email)->queue(new OriginalsOrderReceived($order));

        return response()->json([
            'data' => [
                'reference' => $order->reference,
                'outfit' => $order->outfit_name,
                'lead_time' => $outfit->lead_time,
            ],
            'message' => 'Thank you! Your order has been received.',
        ], 201);
    }

    /**
     * Every active measurement this outfit needs must be present; anything else
     * sent is dropped, so the stored order only holds known keys.
     *
     * @param  array<string, mixed>  $sent
     * @return array<string, float>
     */
    protected function checkMeasurements(OriginalsOutfit $outfit, array $sent): array
    {
        $fields = OriginalsMeasurementField::active()->get()
            ->filter(fn (OriginalsMeasurementField $f) => $f->appliesTo($outfit->gender));

        $errors = [];
        $clean = [];

        foreach ($fields as $field) {
            $value = $sent[$field->key] ?? null;
            if (! is_numeric($value) || (float) $value <= 0) {
                $errors["measurements.{$field->key}"] = ["{$field->label} is required."];

                continue;
            }
            $clean[$field->key] = (float) $value;
        }

        if ($errors) {
            throw ValidationException::withMessages($errors);
        }

        return $clean;
    }
}
