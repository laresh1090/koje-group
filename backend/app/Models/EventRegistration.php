<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class EventRegistration extends Model
{
    protected $fillable = [
        'event_id',
        'user_id',
        'name',
        'email',
        'phone',
        'notes',
        'form_submission_id',
        'confirmation_email_sent_at',
        'followup_email_sent_at',
    ];

    protected function casts(): array
    {
        return [
            'confirmation_email_sent_at' => 'datetime',
            'followup_email_sent_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<Event, $this>
     */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    /**
     * The answers given on the registration form, when there were any.
     *
     * @return BelongsTo<FormSubmission, $this>
     */
    public function submission(): BelongsTo
    {
        return $this->belongsTo(FormSubmission::class, 'form_submission_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @return HasMany<EventEmailLog, $this>
     */
    public function emailLogs(): HasMany
    {
        return $this->hasMany(EventEmailLog::class);
    }

    /**
     * Whether a lifecycle email of the given type has already been sent.
     */
    public function hasSent(string $type): bool
    {
        return $this->emailLogs()->where('type', $type)->exists();
    }
}
