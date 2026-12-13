<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\OriginalsBulkRequestReceived;
use App\Models\OriginalsBulkRequest;
use App\Models\OriginalsBulkRequestFile;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Uniform and bulk production quote requests (two pages, one desk: see KINDS). Guests and signed-in visitors.
 * No price is promised: the team replies with a quote.
 */
class OriginalsBulkRequestController extends Controller
{
    public const MIN_QUANTITY = 10;

    public const MAX_FILE_KB = 10240;

    /** The choices the request form offers, so the form and the rules never drift apart. */
    public function options(Request $request): JsonResponse
    {
        $kind = $this->kindOf($request->query('kind'));

        return response()->json([
            'kind' => $kind,
            'org_types' => OriginalsBulkRequest::orgTypesFor($kind),
            'items' => OriginalsBulkRequest::KIND_ITEMS[$kind],
            'min_quantity' => self::MIN_QUANTITY,
        ]);
    }

    /** `production` or (by default) `uniforms`. */
    protected function kindOf(mixed $kind): string
    {
        return is_string($kind) && isset(OriginalsBulkRequest::KINDS[$kind]) ? $kind : 'uniforms';
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user('sanctum');
        if ($user) {
            $request->mergeIfMissing(['contact_name' => $user->name, 'email' => $user->email]);
        }

        $request->validate(['kind' => ['nullable', Rule::in(array_keys(OriginalsBulkRequest::KINDS))]]);
        $kind = $this->kindOf($request->input('kind'));
        $items = OriginalsBulkRequest::KIND_ITEMS[$kind];

        $data = $request->validate([
            'organisation' => ['required', 'string', 'max:255'],
            'org_type' => ['required', Rule::in(OriginalsBulkRequest::KIND_ORG_TYPES[$kind])],
            'contact_name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255'],
            'phone' => ['required', 'string', 'min:7', 'max:40'],
            'city' => ['nullable', 'string', 'max:120'],
            'contact_by' => ['nullable', Rule::in(['whatsapp', 'call', 'email'])],

            'items' => ['required', 'array', 'min:1', 'max:'.count($items)],
            'items.*' => ['string', Rule::in($items)],
            'quantity' => ['required', 'integer', 'min:'.self::MIN_QUANTITY, 'max:100000'],

            'sizing_method' => ['required', Rule::in(OriginalsBulkRequest::SIZING_METHODS)],
            'size_breakdown' => ['required_if:sizing_method,breakdown', 'nullable', 'array', 'max:20'],
            'size_breakdown.*.size' => ['required', 'string', 'max:30'],
            'size_breakdown.*.quantity' => ['required', 'integer', 'min:1', 'max:100000'],

            'deadline' => ['nullable', 'date', 'after_or_equal:today'],
            'budget' => ['nullable', 'string', 'max:120'],
            'fabric_preference' => ['nullable', 'string', 'max:2000'],
            'colours' => ['nullable', 'string', 'max:255'],
            'needs_branding' => ['boolean'],
            'notes' => ['nullable', 'string', 'max:3500'],

            'logo' => ['nullable', 'array', 'max:2'],
            'logo.*' => ['file', 'mimes:jpg,jpeg,png,webp,svg,pdf,ai,eps', 'max:'.self::MAX_FILE_KB],
            'references' => ['nullable', 'array', 'max:6'],
            'references.*' => ['file', 'mimes:jpg,jpeg,png,webp,heic,pdf,ai,psd,zip', 'max:'.self::MAX_FILE_KB],
            'sheet' => ['nullable', 'array', 'max:3'],
            'sheet.*' => ['file', 'mimes:xlsx,xls,csv,pdf,jpg,jpeg,png,doc,docx', 'max:'.self::MAX_FILE_KB],
        ], [], [
            'size_breakdown.*.size' => 'size',
            'size_breakdown.*.quantity' => 'quantity for that size',
            'org_type' => 'type of organisation',
        ]);

        $method = $data['sizing_method'];

        if ($method === 'sheet' && ! $request->hasFile('sheet')) {
            throw ValidationException::withMessages(['sheet' => ['Upload your size list, or choose another sizing option.']]);
        }

        $breakdown = $method === 'breakdown' ? array_values($data['size_breakdown'] ?? []) : null;

        $bulk = DB::transaction(function () use ($request, $data, $method, $breakdown, $user, $kind) {
            $bulk = OriginalsBulkRequest::create([
                'kind' => $kind,
                'user_id' => $user?->id,
                'organisation' => $data['organisation'],
                'org_type' => $data['org_type'],
                'contact_name' => $data['contact_name'],
                'email' => $data['email'],
                'phone' => $data['phone'],
                'city' => $data['city'] ?? null,
                'contact_by' => $data['contact_by'] ?? 'whatsapp',
                'items' => array_values(array_unique($data['items'])),
                'quantity' => $data['quantity'],
                'sizing_method' => $method,
                'size_breakdown' => $breakdown,
                'deadline' => $data['deadline'] ?? null,
                'budget' => $data['budget'] ?? null,
                'fabric_preference' => $data['fabric_preference'] ?? null,
                'colours' => $data['colours'] ?? null,
                'needs_branding' => $data['needs_branding'] ?? false,
                'notes' => $data['notes'] ?? null,
            ]);

            $kinds = ['logo' => 'logo', 'references' => 'reference'];
            if ($method === 'sheet') {
                $kinds['sheet'] = 'sheet';
            }

            foreach ($kinds as $input => $kind) {
                /** @var UploadedFile $file */
                foreach ($request->file($input, []) as $file) {
                    $bulk->files()->create([
                        'kind' => $kind,
                        'path' => $file->store('originals-bulk/'.now()->format('Y/m'), OriginalsBulkRequestFile::DISK),
                        'original_name' => Str::limit($file->getClientOriginalName(), 200, ''),
                        'mime' => $file->getMimeType(),
                        'size' => $file->getSize(),
                    ]);
                }
            }

            return $bulk;
        });

        Mail::to($bulk->email)->queue(new OriginalsBulkRequestReceived($bulk));

        return response()->json([
            'data' => ['reference' => $bulk->reference],
            'message' => 'Thank you! Your request has been received.',
        ], 201);
    }
}
