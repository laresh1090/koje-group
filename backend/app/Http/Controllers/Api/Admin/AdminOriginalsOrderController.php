<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Api\Admin\Concerns\PaginatesAdminLists;
use App\Http\Controllers\Controller;
use App\Http\Resources\OriginalsOrderResource;
use App\Models\OriginalsOrder;
use App\Models\OriginalsOrderFile;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * The Koje Originals order desk: list, open, and move orders along.
 */
class AdminOriginalsOrderController extends Controller
{
    use PaginatesAdminLists;

    public function index(Request $request): AnonymousResourceCollection
    {
        $orders = OriginalsOrder::query()
            ->with('outfit')
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->string('status')))
            ->when($request->filled('search'), function ($q) use ($request) {
                $term = '%'.$request->string('search').'%';
                $q->where(fn ($w) => $w->where('reference', 'like', $term)
                    ->orWhere('name', 'like', $term)
                    ->orWhere('email', 'like', $term)
                    ->orWhere('phone', 'like', $term)
                    ->orWhere('outfit_name', 'like', $term));
            })
            ->latest()
            ->paginate(self::PER_PAGE);

        return OriginalsOrderResource::collection($orders)->additional([
            'statuses' => OriginalsOrder::STATUSES,
            'counts' => OriginalsOrder::selectRaw('status, count(*) as total')->groupBy('status')->pluck('total', 'status'),
        ]);
    }

    public function show(OriginalsOrder $order): OriginalsOrderResource
    {
        return new OriginalsOrderResource($order->load(['outfit', 'files']));
    }

    /** Status and internal notes are the only things the team edits. */
    public function update(Request $request, OriginalsOrder $order): OriginalsOrderResource
    {
        $data = $request->validate([
            'status' => ['sometimes', Rule::in(array_keys(OriginalsOrder::STATUSES))],
            'admin_notes' => ['sometimes', 'nullable', 'string', 'max:5000'],
        ]);

        $order->update($data);

        return new OriginalsOrderResource($order->load(['outfit', 'files']));
    }

    public function destroy(OriginalsOrder $order): JsonResponse
    {
        // Deleting each file row (not a bulk delete) so its stored file goes too.
        $order->files->each->delete();
        $order->delete();

        return response()->json(['message' => 'Order deleted.']);
    }

    /** Open an uploaded measurement file. Reachable only through a signed link. */
    public function file(OriginalsOrderFile $file): StreamedResponse
    {
        return Storage::disk(OriginalsOrderFile::DISK)->response($file->path, $file->original_name);
    }
}
