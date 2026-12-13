<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;

/**
 * A logo, reference photo or staff size sheet sent with a bulk request.
 * Private disk; opened only through a short-lived signed link.
 */
class OriginalsBulkRequestFile extends Model
{
    public const DISK = 'local';

    public const KINDS = ['logo', 'reference', 'sheet'];

    protected $fillable = ['originals_bulk_request_id', 'kind', 'path', 'original_name', 'mime', 'size'];

    protected function casts(): array
    {
        return ['size' => 'integer'];
    }

    protected static function booted(): void
    {
        static::deleted(fn (self $file) => Storage::disk(self::DISK)->delete($file->path));
    }

    /** @return BelongsTo<OriginalsBulkRequest, $this> */
    public function bulkRequest(): BelongsTo
    {
        return $this->belongsTo(OriginalsBulkRequest::class, 'originals_bulk_request_id');
    }

    /** A link an admin can open for the next hour. */
    public function signedUrl(): string
    {
        return URL::temporarySignedRoute('originals-bulk-files.show', now()->addHour(), ['file' => $this->id]);
    }
}
