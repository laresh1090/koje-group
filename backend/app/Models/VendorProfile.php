<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

/**
 * A business that trades with Koje.
 *
 * Permanent and edition-independent: applications, fees and history hang off
 * this row, not off the user. One person may own several profiles — see the
 * migration for why a business rather than a person is the unit here.
 */
class VendorProfile extends Model
{
    protected $fillable = [
        'user_id',
        'business_name',
        'slug',
        'contact_name',
        'email',
        'phone',
        'location',
        'category',
        'description',
        'years_in_operation',
        'employee_count',
        'registration_status',
        'website',
        'instagram',
        'tiktok',
        'facebook',
        'x_handle',
        'logo_path',
        'is_public',
        'is_preferred',
        'internal_notes',
    ];

    /**
     * Mirrors the database defaults so a freshly created profile reports the
     * right flags without being refetched — the same reasoning as Event.
     */
    protected $attributes = [
        'is_public' => false,
        'is_preferred' => false,
    ];

    protected function casts(): array
    {
        return [
            'is_public' => 'boolean',
            'is_preferred' => 'boolean',
            'years_in_operation' => 'integer',
            'employee_count' => 'integer',
        ];
    }

    protected static function booted(): void
    {
        static::saving(function (self $profile) {
            // Lowercased on the way in, exactly as FormSubmission does, so
            // SupporterAccountLinker can match this row to a claimed account.
            if ($profile->email) {
                $profile->email = mb_strtolower(trim($profile->email));
            }

            if (blank($profile->slug) && filled($profile->business_name)) {
                $profile->slug = static::uniqueSlug($profile->business_name, $profile->id);
            }
        });
    }

    /**
     * A unique slug for a business name.
     *
     * Same shape as Event::uniqueSlug — two businesses may legitimately share a
     * name, so the suffix loop is not optional here.
     */
    public static function uniqueSlug(string $name, ?int $ignoreId = null): string
    {
        $base = Str::slug($name) ?: 'vendor';
        $slug = $base;
        $i = 2;

        while (static::where('slug', $slug)
            ->when($ignoreId, fn ($q) => $q->where('id', '!=', $ignoreId))
            ->exists()
        ) {
            $slug = "{$base}-{$i}";
            $i++;
        }

        return $slug;
    }

    public function getRouteKeyName(): string
    {
        return 'slug';
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @return HasMany<VendorProfilePhoto, $this>
     */
    public function photos(): HasMany
    {
        return $this->hasMany(VendorProfilePhoto::class)->orderBy('position');
    }

    /**
     * Applications newest-edition first — which is what "history" means when an
     * admin opens a vendor.
     *
     * @return HasMany<VendorApplication, $this>
     */
    public function applications(): HasMany
    {
        return $this->hasMany(VendorApplication::class)->latest('created_at');
    }

    /**
     * Whether this business has ever actually traded with us.
     *
     * Confirmed, not merely accepted: an accepted vendor who never paid and
     * expired did not participate, and counting them would overstate both the
     * returning rate and the vendor's own history.
     *
     * Prefers an already-loaded relation so the admin list does not fire a query
     * per row — the N+1 that Event::isFull() documents.
     */
    public function hasParticipated(): bool
    {
        if ($this->relationLoaded('applications')) {
            return $this->applications
                ->contains(fn (VendorApplication $a) => $a->status === VendorApplication::STATUS_CONFIRMED);
        }

        return $this->applications()
            ->where('status', VendorApplication::STATUS_CONFIRMED)
            ->exists();
    }
}
