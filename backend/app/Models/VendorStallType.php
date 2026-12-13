<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * One kind of stall at one edition, with its price and how many exist.
 *
 * The amount here is the CURRENT price. It is snapshotted onto the application
 * at acceptance, so editing it never re-prices a vendor already quoted.
 */
class VendorStallType extends Model
{
    protected $fillable = [
        'event_id',
        'name',
        'description',
        'amount',
        'currency',
        'capacity',
        'position',
        'is_active',
    ];

    protected $attributes = [
        'currency' => 'NGN',
        'is_active' => true,
    ];

    protected function casts(): array
    {
        return [
            'amount' => 'decimal:2',
            'capacity' => 'integer',
            'position' => 'integer',
            'is_active' => 'boolean',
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
     * Applications assigned this tier, whatever their status.
     *
     * @return HasMany<VendorApplication, $this>
     */
    public function applications(): HasMany
    {
        return $this->hasMany(VendorApplication::class, 'assigned_stall_type_id');
    }

    /**
     * Applications assigned this tier that are actually holding one of its slots.
     *
     * Expired, rejected, withdrawn and cancelled applications are excluded, which
     * is precisely what makes the payment deadline meaningful — letting an
     * unpaid acceptance lapse hands the slot back automatically.
     *
     * @return HasMany<VendorApplication, $this>
     */
    public function holdingApplications(): HasMany
    {
        return $this->applications()
            ->whereIn('status', VendorApplication::STATUSES_HOLDING_A_SLOT);
    }

    /**
     * Pre-count holding applications so has_room / occupied_count / remaining
     * don't each run a COUNT per tier per row in application lists.
     */
    public function scopeWithOccupancy(Builder $query): Builder
    {
        return $query->withCount('holdingApplications');
    }

    /**
     * How many of this tier's slots are taken.
     *
     * Prefers a count loaded via withCount('holdingApplications') so a list of
     * tiers does not fire a COUNT per row — the N+1 that Event::isFull()
     * documents having already shipped once.
     */
    public function occupiedCount(): int
    {
        return $this->holding_applications_count ?? $this->holdingApplications()->count();
    }

    /**
     * Whether another vendor can still be accepted into this tier.
     *
     * A null capacity means unlimited.
     */
    public function hasRoom(): bool
    {
        if ($this->capacity === null) {
            return true;    // uncapped
        }

        return $this->occupiedCount() < $this->capacity;
    }

    /**
     * Slots left, or null when the tier is uncapped.
     */
    public function remaining(): ?int
    {
        if ($this->capacity === null) {
            return null;
        }

        return max(0, $this->capacity - $this->occupiedCount());
    }
}
