<?php

namespace App\Models;

use App\Services\DonationAccountResolver;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

class Event extends Model
{
    /** A normal event: guests register, nothing else. */
    public const TYPE_NORMAL = 'normal';

    /** A pop-up market: guests register, and vendors register, get selected and pay. */
    public const TYPE_POPUP = 'popup';

    public const TYPES = [self::TYPE_NORMAL, self::TYPE_POPUP];

    protected $fillable = [
        'title',
        'slug',
        'event_type',
        'vendor_registrations_closed',
        'vendor_registration_closes_at',
        'vendor_success_title',
        'vendor_success_body',
        'registration_success_title',
        'registration_success_body',
        'vendor_fee',
        'summary',
        'description',
        'expectations',
        'starts_at',
        'ends_at',
        'venue',
        'address',
        'banner_image',
        'capacity',
        'registrations_closed',
        'registration_closes_at',
        'is_published',
        'donations_enabled',
        'volunteers_enabled',
        'vendor_applications_enabled',
        'vendor_applications_open_at',
        'vendor_applications_close_at',
        'vendor_capacity',
        'vendor_payment_window_days',
        'vendor_guide',
        'vendor_marketing_copy',
        'agreement_version',
        'agreement_body',
        'created_by',
    ];

    /**
     * Mirrors the database defaults so a freshly created Event reports the right
     * flags without being refetched — otherwise these read as null until reload,
     * and `! $event->donations_enabled` would wrongly look disabled.
     */
    protected $attributes = [
        'donations_enabled' => true,
        'volunteers_enabled' => false,
        'registrations_closed' => false,
        // Off by default so the vendor platform can ship to production before
        // it is switched on, leaving every existing event behaving as it does
        // today. Mirrored here as well as in the migration for the reason given
        // above: without it these read as null until the row is refetched.
        'vendor_applications_enabled' => false,
        'vendor_payment_window_days' => 7,
        'event_type' => self::TYPE_NORMAL,
        'vendor_registrations_closed' => false,
    ];

    protected function casts(): array
    {
        return [
            'starts_at' => 'datetime',
            'ends_at' => 'datetime',
            'registration_closes_at' => 'datetime',
            'expectations' => 'array',
            'is_published' => 'boolean',
            'donations_enabled' => 'boolean',
            'volunteers_enabled' => 'boolean',
            'registrations_closed' => 'boolean',
            'capacity' => 'integer',
            'vendor_applications_enabled' => 'boolean',
            'vendor_applications_open_at' => 'datetime',
            'vendor_applications_close_at' => 'datetime',
            'vendor_capacity' => 'integer',
            'vendor_payment_window_days' => 'integer',
            'vendor_registrations_closed' => 'boolean',
            'vendor_registration_closes_at' => 'datetime',
            'vendor_fee' => 'decimal:2',
        ];
    }

    protected static function booted(): void
    {
        // Auto-generate a unique slug from the title when one isn't supplied.
        static::saving(function (Event $event) {
            if (blank($event->slug) && filled($event->title)) {
                $event->slug = static::uniqueSlug($event->title, $event->id);
            }
        });
    }

    public static function uniqueSlug(string $title, ?int $ignoreId = null): string
    {
        $base = Str::slug($title) ?: 'event';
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
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /**
     * @return HasMany<EventRegistration, $this>
     */
    public function registrations(): HasMany
    {
        return $this->hasMany(EventRegistration::class);
    }

    /** Vendor sign-ups for a pop-up market (default form or the event's own). */
    public function popupVendorApplications(): HasMany
    {
        return $this->hasMany(FormSubmission::class)
            ->whereHas('form', fn ($q) => $q->ofKind(FormDefinition::KEY_POPUP_VENDOR));
    }

    /**
     * @return HasMany<EventScheduleOverride, $this>
     */
    public function scheduleOverrides(): HasMany
    {
        return $this->hasMany(EventScheduleOverride::class);
    }

    /**
     * @return HasMany<EventDonation, $this>
     */
    public function donations(): HasMany
    {
        return $this->hasMany(EventDonation::class);
    }

    /**
     * Accounts scoped to this event only. Use DonationAccountResolver to get the
     * accounts actually shown, which falls back to the global ones.
     *
     * @return HasMany<DonationAccount, $this>
     */
    public function donationAccounts(): HasMany
    {
        return $this->hasMany(DonationAccount::class);
    }

    /**
     * Attach the accounts this event actually shows, under a relation name so
     * EventResource can emit them via whenLoaded() and omit them elsewhere.
     *
     * The global-fallback half of the cascade is not expressible as an Eloquent
     * relation, so the resolver's result is set directly.
     */
    public function loadResolvedDonationAccounts(DonationAccountResolver $resolver): static
    {
        return $this->setRelation(
            'resolvedDonationAccounts',
            $resolver->forEvent($this),
        );
    }

    /**
     * Whether registrations have reached capacity.
     *
     * Prefers the `registrations_count` that list queries already load via
     * withCount(). Without that preference this fires a COUNT(*) per event row
     * — a 12-query N+1 on the public event list, which is the busiest
     * unauthenticated endpoint we have.
     */
    public function isFull(): bool
    {
        if ($this->capacity === null) {
            return false;
        }

        $count = $this->registrations_count ?? $this->registrations()->count();

        return $count >= $this->capacity;
    }

    /**
     * What EventResource reads per row (is_full, feedback_enabled), loaded up
     * front. Use it wherever events are listed or nested in a list —
     * `->with(['event' => fn ($q) => $q->withListingData()])` — or each row
     * costs up to three extra queries.
     */
    public function scopeWithListingData(Builder $query): Builder
    {
        return $query->withCount('registrations')->with('formSettings.form');
    }

    public function formSettings(): HasMany
    {
        return $this->hasMany(EventFormSetting::class);
    }

    /**
     * Whether the per-event feedback form is switched on.
     *
     * Reads an already-loaded formSettings relation when there is one, so the
     * admin event list does not fire a query per row — the same N+1 that
     * isFull() had. Falls back to a lookup for a single unloaded event.
     */
    public function feedbackEnabled(): bool
    {
        if ($this->relationLoaded('formSettings')) {
            return $this->formSettings
                ->firstWhere('form.key', FormDefinition::KEY_FEEDBACK)
                ?->is_enabled ?? false;
        }

        $form = FormDefinition::where('key', FormDefinition::KEY_FEEDBACK)->first();

        return $form ? EventFormSetting::enabledFor($this, $form) : false;
    }

    /**
     * Whether the event has already happened.
     *
     * Derived, never stored: an event becomes past the moment its end time
     * passes, with nothing to run and nothing to keep in sync. Falls back to
     * starts_at for events with no explicit end.
     */
    public function hasEnded(): bool
    {
        return ($this->ends_at ?? $this->starts_at)?->isPast() ?? false;
    }

    /**
     * Whether the event is still taking sign-ups.
     *
     * Three independent reasons to be closed, one answer. Capacity is
     * deliberately not among them — see the note in EventRegistrationController.
     */
    public function acceptsRegistrations(): bool
    {
        if ($this->registrations_closed) {
            return false;   // closed by hand
        }

        if ($this->registration_closes_at?->isPast()) {
            return false;   // closing time reached
        }

        return ! $this->hasEnded();
    }

    /**
     * @return HasMany<VendorStallType, $this>
     */
    public function stallTypes(): HasMany
    {
        return $this->hasMany(VendorStallType::class)->orderBy('position');
    }

    /**
     * @return HasMany<VendorApplication, $this>
     */
    public function vendorApplications(): HasMany
    {
        return $this->hasMany(VendorApplication::class);
    }

    /**
     * The marketing kit offered to this edition's vendors.
     *
     * @return HasMany<EventVendorResource, $this>
     */
    public function vendorResources(): HasMany
    {
        return $this->hasMany(EventVendorResource::class)->orderBy('position');
    }

    /**
     * Whether this edition is taking vendor applications right now.
     *
     * Shaped exactly like acceptsRegistrations(): several independent reasons to
     * be closed, one boolean answer. The window is deliberately separate from
     * the guest registration window — vendor applications close weeks earlier.
     *
     * Vendor capacity is not among the reasons, for the same reason guest
     * capacity is not: a full edition should still collect applications, because
     * acceptances lapse and a waitlist is exactly what fills the gap.
     */
    public function acceptsVendorApplications(): bool
    {
        if (! $this->vendor_applications_enabled) {
            return false;
        }

        if ($this->vendor_applications_open_at?->isFuture()) {
            return false;   // not open yet
        }

        if ($this->vendor_applications_close_at?->isPast()) {
            return false;   // window has closed
        }

        return ! $this->hasEnded();
    }

    /**
     * Why vendor applications are closed, for the public page to explain itself.
     * Null when they are open.
     */
    public function vendorApplicationsClosedReason(): ?string
    {
        if (! $this->vendor_applications_enabled) {
            return 'disabled';
        }

        if ($this->hasEnded()) {
            return 'ended';
        }

        if ($this->vendor_applications_open_at?->isFuture()) {
            return 'not_open';
        }

        if ($this->vendor_applications_close_at?->isPast()) {
            return 'closed';
        }

        return null;
    }

    public function isPopup(): bool
    {
        return $this->event_type === self::TYPE_POPUP;
    }

    /**
     * Vendors the team has selected (or once selected) for this pop-up market.
     *
     * @return HasMany<PopupVendor, $this>
     */
    public function popupVendors(): HasMany
    {
        return $this->hasMany(PopupVendor::class);
    }

    /**
     * Whether a pop-up market is taking vendor sign-ups right now. Separate from
     * guest registration so the team can close one and keep the other open.
     */
    public function acceptsVendorRegistrations(): bool
    {
        return $this->isPopup()
            && ! $this->vendor_registrations_closed
            && ! $this->vendor_registration_closes_at?->isPast()   // closing time reached
            && ! $this->hasEnded();
    }

    /**
     * Why registrations are closed, for the public page to explain itself.
     * Null when they are open.
     */
    public function registrationClosedReason(): ?string
    {
        if ($this->hasEnded()) {
            return 'ended';
        }

        if ($this->registrations_closed || $this->registration_closes_at?->isPast()) {
            return 'closed';
        }

        return null;
    }
}
