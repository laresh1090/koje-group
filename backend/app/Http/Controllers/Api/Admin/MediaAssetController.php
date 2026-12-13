<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\MediaAsset;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

/**
 * Reusable image library for the campaign editor (and any email image needs).
 */
class MediaAssetController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        // Filterable by kind so the vendor-resource picker can ask for videos
        // without the caller wading through every campaign image. No filter
        // means everything, which is what the campaign editor already expects.
        $query = MediaAsset::latest();

        if ($kind = $request->query('kind')) {
            $query->where('kind', $kind);
        }

        return response()->json([
            'data' => $query->limit(200)->get(),
        ]);
    }

    /**
     * Upload a file to the library.
     *
     * Accepts images as it always did, and now also PDFs and video, because a
     * vendor marketing kit is flyers and promo clips rather than pictures. The
     * field is still called `image` so the campaign editor keeps working
     * untouched — renaming it would break a caller for no gain.
     *
     * Limits differ by kind on purpose: 5 MB was right for a campaign image and
     * is nowhere near enough for a 30-second promo video, but letting a 50 MB
     * file through the image path would be a regression.
     */
    public function store(Request $request): JsonResponse
    {
        $request->validate([
            'image' => [
                'required',
                'file',
                'mimes:jpeg,jpg,png,webp,gif,pdf,mp4,webm,mov',
                'max:51200',    // 50 MB — video. Images are held to 5 MB below.
            ],
        ]);

        $file = $request->file('image');
        $kind = $this->kindFor($file->getMimeType());

        if ($kind === 'image' && $file->getSize() > 5 * 1024 * 1024) {
            return response()->json([
                'message' => 'Images must be 5 MB or smaller.',
                'errors' => ['image' => ['Images must be 5 MB or smaller.']],
            ], 422);
        }

        $path = $file->store('media', 'public');

        $asset = MediaAsset::create([
            'path' => $path,
            'original_name' => $file->getClientOriginalName(),
            'mime' => $file->getMimeType(),
            'kind' => $kind,
            'size' => $file->getSize(),
            'uploaded_by' => $request->user()->id,
        ]);

        return response()->json(['data' => $asset], 201);
    }

    /**
     * Broad category from the MIME type, so the picker can filter — an admin
     * attaching a promo video should not scroll past every logo ever uploaded.
     */
    protected function kindFor(?string $mime): string
    {
        return match (true) {
            str_starts_with((string) $mime, 'image/') => 'image',
            str_starts_with((string) $mime, 'video/') => 'video',
            $mime === 'application/pdf' => 'document',
            default => 'other',
        };
    }

    public function destroy(MediaAsset $media): JsonResponse
    {
        Storage::disk('public')->delete($media->path);
        $media->delete();

        return response()->json(null, 204);
    }
}
