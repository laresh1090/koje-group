<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class ImageUploadController extends Controller
{
    /**
     * Store an uploaded image on the public disk and return its URL. Used by the
     * admin event form for banner images.
     */
    public function store(Request $request): JsonResponse
    {
        $request->validate([
            'image' => ['required', 'image', 'mimes:jpeg,jpg,png,webp,gif', 'max:5120'],
        ]);

        $path = $request->file('image')->store('events', 'public');

        return response()->json([
            'path' => $path,
            // Relative on purpose: Storage::url() bakes APP_URL into the value
            // that gets saved on the event, so a wrong APP_URL (or a later
            // domain change) broke every banner. The frontend's imageUrl()
            // prefixes "/storage/..." with the API origin it already knows.
            'url' => '/storage/'.ltrim($path, '/'),
            'absolute_url' => asset(Storage::url($path)),
        ], 201);
    }
}
