<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A receiving account shown to donors in the "Support this event" modal.
 *
 * A row with an event_id belongs to that event and wins over the global rows;
 * a row with a null event_id is offered on every event. Resolution lives in
 * DonationAccountResolver, mirroring how ScheduleResolver layers a per-event
 * override over a global default.
 *
 * These are the accounts money is sent TO, so they are public by design. No
 * donor banking details are collected anywhere in this feature.
 */
class DonationAccount extends Model
{
    public const CURRENCY_NGN = 'NGN';

    public const CURRENCY_USD = 'USD';

    public const CURRENCIES = [
        self::CURRENCY_NGN,
        self::CURRENCY_USD,
    ];

    protected $fillable = [
        'event_id',
        'currency',
        'bank_name',
        'account_name',
        'account_number',
        'extra_details',
        'instructions',
        'is_active',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'sort_order' => 'integer',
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
     * @param  Builder<DonationAccount>  $query
     */
    public function scopeActive(Builder $query): void
    {
        $query->where('is_active', true);
    }

    /**
     * Display order within a currency group.
     *
     * @param  Builder<DonationAccount>  $query
     */
    public function scopeOrdered(Builder $query): void
    {
        $query->orderBy('sort_order')->orderBy('id');
    }
}
