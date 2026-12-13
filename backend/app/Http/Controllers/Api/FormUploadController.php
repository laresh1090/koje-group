<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\FormField;
use App\Models\FormUpload;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Uploads for "File upload" questions, and the signed link admins open them by.
 */
class FormUploadController extends Controller
{
    /**
     * Store one file for one question and hand back the token the form then
     * submits as that question's answer. The allowed types and size come from
     * the question itself.
     */
    public function store(Request $request): JsonResponse
    {
        $request->validate([
            'field_id' => ['required', 'integer'],
        ]);

        $field = FormField::where('id', $request->integer('field_id'))
            ->where('type', FormField::TYPE_FILE)
            ->firstOrFail();

        $request->validate(
            ['file' => ['required', 'file', ...$field->fileRules()]],
            [],
            ['file' => $field->label]
        );

        $file = $request->file('file');

        $upload = FormUpload::create([
            'token' => Str::random(48),
            'form_field_id' => $field->id,
            'path' => $file->store('form-uploads/'.now()->format('Y/m'), FormUpload::DISK),
            'original_name' => Str::limit($file->getClientOriginalName(), 200, ''),
            'mime' => $file->getMimeType(),
            'size' => $file->getSize(),
        ]);

        return response()->json(['data' => [
            'token' => $upload->token,
            'name' => $upload->original_name,
            'size' => $upload->size,
        ]], 201);
    }

    /** Open an uploaded file. Only reachable through a signed, expiring link. */
    public function show(Request $request, string $token): StreamedResponse
    {
        $upload = FormUpload::where('token', $token)->firstOrFail();
        $disk = Storage::disk(FormUpload::DISK);

        // `download` is part of the signature, so it cannot be added by hand.
        return $request->boolean('download')
            ? $disk->download($upload->path, $upload->original_name)
            // Inline, so images and PDFs open in the browser tab.
            : $disk->response($upload->path, $upload->original_name);
    }
}
