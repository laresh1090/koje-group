<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;

/**
 * A measurement sheet or photo uploaded with an order. Stored on the PRIVATE
 * disk and only opened through a short-lived signed link.
 */
class OriginalsOrderFile extends Model
{
    public const DISK = 'local';

    protected $fillable = ['originals_order_id', 'path', 'original_name', 'mime', 'size'];

    protected function casts(): array
    {
        return ['size' => 'integer'];
    }

    protected static function booted(): void
    {
        // Remove the stored file along with the row.
        static::deleted(fn (self $file) => Storage::disk(self::DISK)->delete($file->path));
    }

    /** @return BelongsTo<OriginalsOrder, $this> */
    public function order(): BelongsTo
    {
        return $this->belongsTo(OriginalsOrder::class, 'originals_order_id');
    }

    /** A link an admin can open for the next hour. */
    public function signedUrl(): string
    {
        return URL::temporarySignedRoute('originals-order-files.show', now()->addHour(), ['file' => $this->id]);
    }
}
