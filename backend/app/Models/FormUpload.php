<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Prunable;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;

/**
 * A file uploaded for a "File upload" question.
 *
 * Stored on the private disk; the answer holds `token`, and admins open the
 * file through a short-lived signed link. Uploads that never became part of a
 * submission are pruned after a day.
 */
class FormUpload extends Model
{
    use Prunable;

    public const DISK = 'local';

    protected $fillable = [
        'token',
        'form_field_id',
        'form_submission_id',
        'path',
        'original_name',
        'mime',
        'size',
    ];

    public function field(): BelongsTo
    {
        return $this->belongsTo(FormField::class, 'form_field_id');
    }

    /** A signed link that opens the file for an hour. */
    public function temporaryUrl(): string
    {
        return URL::temporarySignedRoute('form-uploads.show', now()->addHour(), ['token' => $this->token]);
    }

    /** The same, but saves the file instead of opening it. */
    public function temporaryDownloadUrl(): string
    {
        return URL::temporarySignedRoute('form-uploads.show', now()->addHour(), [
            'token' => $this->token,
            'download' => 1,
        ]);
    }

    public function prunable(): Builder
    {
        return static::whereNull('form_submission_id')->where('created_at', '<', now()->subDay());
    }

    protected function pruning(): void
    {
        Storage::disk(self::DISK)->delete($this->path);
    }
}
