<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Koje Originals settings — a single row (created by its migration).
 */
class OriginalsSetting extends Model
{
    public const VIDEO_YOUTUBE = 'youtube';

    public const VIDEO_FILE = 'file';

    protected $fillable = ['guide_video_type', 'guide_video_youtube_id', 'guide_video_path'];

    public static function current(): self
    {
        return static::query()->first() ?? static::create([]);
    }

    /**
     * The guide video as the frontend renders it, or null when none is set.
     *
     * @return array{kind: string, id?: string, src?: string, title: string}|null
     */
    public function guideVideo(): ?array
    {
        $title = 'How to measure yourself';

        if ($this->guide_video_type === self::VIDEO_YOUTUBE && $this->guide_video_youtube_id) {
            return ['kind' => 'youtube', 'id' => $this->guide_video_youtube_id, 'title' => $title];
        }

        if ($this->guide_video_type === self::VIDEO_FILE && $this->guide_video_path) {
            // Relative, for the same reason as ImageUploadController: imageUrl()
            // on the frontend prefixes /storage/... with the API origin.
            return ['kind' => 'file', 'src' => '/storage/'.ltrim($this->guide_video_path, '/'), 'title' => $title];
        }

        return null;
    }

    /**
     * The video id from anything an admin might paste: a full watch URL, a
     * youtu.be link, a shorts or embed URL, or the bare id.
     */
    public static function youtubeId(string $input): ?string
    {
        $input = trim($input);

        if (preg_match('/^[A-Za-z0-9_-]{11}$/', $input)) {
            return $input;
        }

        if (preg_match('~(?:youtube\.com/(?:watch\?(?:.*&)?v=|embed/|shorts/|live/)|youtu\.be/)([A-Za-z0-9_-]{11})~', $input, $m)) {
            return $m[1];
        }

        return null;
    }
}
