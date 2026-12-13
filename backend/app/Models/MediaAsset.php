<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

class MediaAsset extends Model
{
    protected $fillable = [
        'path',
        'original_name',
        'mime',
        // Broad category (image | video | document | other) so the picker can
        // filter — the library now holds vendor marketing kits, not only
        // campaign images.
        'kind',
        'size',
        'uploaded_by',
    ];

    protected $appends = ['url', 'absolute_url'];

    public function getUrlAttribute(): string
    {
        return Storage::url($this->path);
    }

    /**
     * Absolute URL — required for images rendered inside emails.
     */
    public function getAbsoluteUrlAttribute(): string
    {
        return asset(Storage::url($this->path));
    }
}
