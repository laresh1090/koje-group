<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A donor's answers to the follow-up questionnaire.
 *
 * May exist without a donation_id: the form is linked from the footer, so it can
 * be filled in by someone whose transfer we cannot tie to a specific row. email
 * is what keeps those responses reconcilable with the rest of a supporter's
 * records.
 */
class DonationQuestionnaire extends Model
{
    public const UPDATES_YES = 'yes';

    public const UPDATES_NO = 'no';

    public const UPDATES_MAYBE = 'maybe';

    protected $fillable = [
        'donation_id',
        'event_id',
        'user_id',
        'full_name',
        'organization',
        'profession',
        'email',
        'country',
        'city',
        'success_definition',
        'wants_updates',
        'answers',
    ];

    protected function casts(): array
    {
        return [
            'answers' => 'array',
        ];
    }

    protected static function booted(): void
    {
        static::saving(function (DonationQuestionnaire $questionnaire) {
            if (filled($questionnaire->email)) {
                $questionnaire->email = mb_strtolower(trim($questionnaire->email));
            }
        });
    }

    /**
     * @return BelongsTo<EventDonation, $this>
     */
    public function donation(): BelongsTo
    {
        return $this->belongsTo(EventDonation::class, 'donation_id');
    }

    /**
     * @return BelongsTo<Event, $this>
     */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
