<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class FormSubmission extends Model
{
    use HasFactory;

    public const STATUS_PENDING = 'pending';

    public const STATUS_ACCEPTED = 'accepted';

    public const STATUS_DECLINED = 'declined';

    public const STATUSES = [
        self::STATUS_PENDING,
        self::STATUS_ACCEPTED,
        self::STATUS_DECLINED,
    ];

    protected $fillable = [
        'form_definition_id',
        'event_id',
        'user_id',
        'donation_id',
        'full_name',
        'email',
        'status',
    ];

    protected $attributes = [
        'status' => self::STATUS_PENDING,
    ];

    /**
     * Normalise the email on the way in, exactly as the other supporter tables
     * do — SupporterAccountLinker matches on a lowercased email, so a stray
     * capital would leave the row unclaimed.
     */
    protected static function booted(): void
    {
        static::saving(function (self $submission) {
            if ($submission->email) {
                $submission->email = mb_strtolower(trim($submission->email));
            }
        });
    }

    public function form(): BelongsTo
    {
        return $this->belongsTo(FormDefinition::class, 'form_definition_id');
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function donation(): BelongsTo
    {
        return $this->belongsTo(EventDonation::class, 'donation_id');
    }

    public function answers(): HasMany
    {
        return $this->hasMany(FormSubmissionAnswer::class);
    }
}
