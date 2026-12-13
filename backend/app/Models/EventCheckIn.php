<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

/**
 * A record that someone arrived.
 *
 * Created claim-first: the unique index on (event, checkable) is what makes a
 * double scan a no-op instead of a second row.
 */
class EventCheckIn extends Model
{
    public const METHOD_QR = 'qr';

    public const METHOD_MANUAL = 'manual';

    public const METHOD_SEARCH = 'search';

    public const METHODS = [
        self::METHOD_QR,
        self::METHOD_MANUAL,
        self::METHOD_SEARCH,
    ];

    protected $fillable = [
        'event_id',
        'checkable_type',
        'checkable_id',
        'checked_in_at',
        'checked_in_by',
        'method',
    ];

    protected $attributes = [
        'method' => self::METHOD_QR,
    ];

    protected function casts(): array
    {
        return [
            'checked_in_at' => 'datetime',
        ];
    }

    public function checkable(): MorphTo
    {
        return $this->morphTo();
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
    public function scanner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'checked_in_by');
    }
}
