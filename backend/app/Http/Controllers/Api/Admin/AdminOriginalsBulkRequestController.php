<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Api\Admin\Concerns\PaginatesAdminLists;
use App\Http\Controllers\Controller;
use App\Http\Resources\OriginalsBulkRequestResource;
use App\Models\OriginalsBulkRequest;
use App\Models\OriginalsBulkRequestFile;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * The uniform / bulk request desk: list, open, quote and move requests along.
 */
class AdminOriginalsBulkRequestController extends Controller
{
    use PaginatesAdminLists;

    public function index(Request $request): AnonymousResourceCollection
    {
        $kind = $request->filled('kind') ? (string) $request->string('kind') : null;

        $requests = OriginalsBulkRequest::query()
            ->when($kind, fn ($q) => $q->where('kind', $kind))
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->string('status')))
            ->when($request->filled('search'), function ($q) use ($request) {
                $term = '%'.$request->string('search').'%';
                $q->where(fn ($w) => $w->where('reference', 'like', $term)
                    ->orWhere('organisation', 'like', $term)
                    ->orWhere('contact_name', 'like', $term)
                    ->orWhere('email', 'like', $term)
                    ->orWhere('phone', 'like', $term));
            })
            ->latest()
            ->paginate(self::PER_PAGE);

        return OriginalsBulkRequestResource::collection($requests)->additional([
            'statuses' => OriginalsBulkRequest::STATUSES,
            'kinds' => OriginalsBulkRequest::KINDS,
            // Status counts within the page filter, so the tabs match the list.
            'counts' => OriginalsBulkRequest::query()
                ->when($kind, fn ($q) => $q->where('kind', $kind))
                ->selectRaw('status, count(*) as total')->groupBy('status')->pluck('total', 'status'),
        ]);
    }

    public function show(OriginalsBulkRequest $bulkRequest): OriginalsBulkRequestResource
    {
        return new OriginalsBulkRequestResource($bulkRequest->load('files'));
    }

    /** Status, the quoted amount and internal notes are what the team edits. */
    public function update(Request $request, OriginalsBulkRequest $bulkRequest): OriginalsBulkRequestResource
    {
        $data = $request->validate([
            'status' => ['sometimes', Rule::in(array_keys(OriginalsBulkRequest::STATUSES))],
            'quoted_amount' => ['sometimes', 'nullable', 'numeric', 'min:0'],
            'admin_notes' => ['sometimes', 'nullable', 'string', 'max:5000'],
        ]);

        $bulkRequest->update($data);

        return new OriginalsBulkRequestResource($bulkRequest->load('files'));
    }

    public function destroy(OriginalsBulkRequest $bulkRequest): JsonResponse
    {
        $bulkRequest->files->each->delete();
        $bulkRequest->delete();

        return response()->json(['message' => 'Request deleted.']);
    }

    /** Open an uploaded file. Reachable only through a signed link. */
    public function file(OriginalsBulkRequestFile $file): StreamedResponse
    {
        return Storage::disk(OriginalsBulkRequestFile::DISK)->response($file->path, $file->original_name);
    }
}
