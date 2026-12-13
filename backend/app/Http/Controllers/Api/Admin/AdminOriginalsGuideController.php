<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\OriginalsMeasurementFieldResource;
use App\Models\OriginalsMeasurementField;
use App\Models\OriginalsOutfit;
use App\Models\OriginalsSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * The measuring guide: which measurements the order form asks for, and the
 * guide video (YouTube or an uploaded file).
 */
class AdminOriginalsGuideController extends Controller
{
    public function fields(): AnonymousResourceCollection
    {
        return OriginalsMeasurementFieldResource::collection(
            OriginalsMeasurementField::orderBy('position')->orderBy('id')->get()
        );
    }

    public function storeField(Request $request): JsonResponse
    {
        $data = $this->validatedField($request);

        $field = OriginalsMeasurementField::create([
            ...$data,
            // The key is generated once from the first label and never changes,
            // so renaming the field later does not orphan stored values.
            'key' => $this->uniqueKey($data['label']),
            'position' => (int) OriginalsMeasurementField::max('position') + 1,
        ]);

        return (new OriginalsMeasurementFieldResource($field))->response()->setStatusCode(201);
    }

    public function updateField(Request $request, OriginalsMeasurementField $field): OriginalsMeasurementFieldResource
    {
        $field->update($this->validatedField($request));

        return new OriginalsMeasurementFieldResource($field);
    }

    /**
     * Old orders keep their values (stored under the key), but they would
     * then show the raw key instead of a label — switching the field off is
     * usually what is wanted.
     */
    public function destroyField(OriginalsMeasurementField $field): JsonResponse
    {
        $field->delete();

        return response()->json(['message' => 'Measurement deleted.']);
    }

    /** Save a new order for the fields: an array of ids, first to last. */
    public function reorderFields(Request $request): JsonResponse
    {
        $ids = $request->validate([
            'ids' => ['required', 'array'],
            'ids.*' => ['integer', 'exists:originals_measurement_fields,id'],
        ])['ids'];

        foreach (array_values($ids) as $i => $id) {
            OriginalsMeasurementField::whereKey($id)->update(['position' => $i]);
        }

        return response()->json(['message' => 'Order saved.']);
    }

    public function video(): JsonResponse
    {
        return response()->json(['video' => OriginalsSetting::current()->guideVideo()]);
    }

    /**
     * Set the guide video: `youtube` (a link or id), `file` (an upload), or
     * `none` to remove it.
     */
    public function updateVideo(Request $request): JsonResponse
    {
        $request->validate([
            'type' => ['required', Rule::in(['youtube', 'file', 'none'])],
            'youtube' => ['required_if:type,youtube', 'nullable', 'string', 'max:255'],
            // 100MB. PHP's upload_max_filesize / post_max_size must allow it too.
            'file' => ['required_if:type,file', 'nullable', 'file', 'mimes:mp4,webm,mov', 'max:102400'],
        ]);

        $setting = OriginalsSetting::current();
        $old = $setting->guide_video_path;

        if ($request->input('type') === 'youtube') {
            $id = OriginalsSetting::youtubeId((string) $request->input('youtube'));
            if (! $id) {
                throw ValidationException::withMessages(['youtube' => ['That does not look like a YouTube link.']]);
            }
            $setting->update(['guide_video_type' => 'youtube', 'guide_video_youtube_id' => $id, 'guide_video_path' => null]);
        } elseif ($request->input('type') === 'file') {
            $path = $request->file('file')->store('originals/videos', 'public');
            $setting->update(['guide_video_type' => 'file', 'guide_video_path' => $path, 'guide_video_youtube_id' => null]);
        } else {
            $setting->update(['guide_video_type' => null, 'guide_video_path' => null, 'guide_video_youtube_id' => null]);
        }

        // Clean up a replaced upload so old videos do not pile up on disk.
        if ($old && $old !== $setting->guide_video_path) {
            Storage::disk('public')->delete($old);
        }

        return response()->json(['video' => $setting->guideVideo()]);
    }

    /** @return array<string, mixed> */
    protected function validatedField(Request $request): array
    {
        return $request->validate([
            'label' => ['required', 'string', 'max:120'],
            'group' => ['required', Rule::in(OriginalsMeasurementField::GROUPS)],
            'how_to' => ['nullable', 'string', 'max:1000'],
            'applies_to' => ['required', 'array', 'min:1'],
            'applies_to.*' => [Rule::in(OriginalsOutfit::GENDERS)],
            'is_active' => ['boolean'],
        ]);
    }

    protected function uniqueKey(string $label): string
    {
        $base = Str::slug($label, '_') ?: 'measurement';
        $key = $base;
        $i = 2;
        while (OriginalsMeasurementField::where('key', $key)->exists()) {
            $key = "{$base}_{$i}";
            $i++;
        }

        return $key;
    }
}
