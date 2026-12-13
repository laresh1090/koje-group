<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * An admin-editable form.
 *
 * Look one up by its key, never by id — the key is the contract between the
 * code and the data, and it is deliberately not editable in the admin.
 */
class FormDefinition extends Model
{
    use HasFactory;

    /** The donor follow-up questionnaire. */
    public const KEY_QUESTIONNAIRE = 'questionnaire';

    /** The volunteer application. */
    public const KEY_VOLUNTEER = 'volunteer';

    /** Partnership and sponsorship enquiries from organisations. */
    public const KEY_PARTNER = 'partner';

    /** Post-event feedback, always tied to the event it is about. */
    public const KEY_FEEDBACK = 'feedback';

    /**
     * The per-edition half of a vendor application.
     *
     * Only what changes between editions lives here — what they are selling this
     * time, what the stall needs. The permanent business identity is on
     * vendor_profiles, so these questions can be rewritten for the next market
     * without touching a vendor's history.
     */
    public const KEY_VENDOR_APPLICATION = 'vendor_application';

    /**
     * What a guest is asked when registering for any event. Its name and email
     * questions are system fields: they become the registration row itself.
     */
    public const KEY_EVENT_REGISTRATION = 'event_registration';

    /** What a vendor is asked when registering for a pop-up market. */
    public const KEY_POPUP_VENDOR = 'popup_vendor';

    /**
     * Forms that only make sense against one event, through their own
     * endpoint. The general /forms/{form}/submit refuses them.
     */
    public const EVENT_ONLY_KEYS = [
        self::KEY_EVENT_REGISTRATION,
        self::KEY_POPUP_VENDOR,
    ];

    /**
     * Forms an event may replace with its own copy, built in the admin like a
     * Google Form. Events without a copy use the default.
     */
    public const PER_EVENT_KEYS = [
        self::KEY_EVENT_REGISTRATION,
        self::KEY_POPUP_VENDOR,
    ];

    protected $fillable = [
        'key',
        'event_id',
        'base_key',
        'title',
        'description',
        'success_title',
        'success_body',
    ];

    /** Routed by key so URLs read /forms/questionnaire, not /forms/1. */
    public function getRouteKeyName(): string
    {
        return 'key';
    }

    public function fields(): HasMany
    {
        return $this->hasMany(FormField::class);
    }

    /**
     * Fields in the order they are shown, with their options.
     *
     * Ordering by step then position is what the wizard relies on to slice the
     * form into pages; without it the steps come back in insertion order.
     */
    public function orderedFields(): HasMany
    {
        return $this->fields()
            ->with(['options' => fn ($q) => $q->where('is_active', true)->orderBy('position')])
            ->orderBy('step')
            ->orderBy('position');
    }

    public function submissions(): HasMany
    {
        return $this->hasMany(FormSubmission::class);
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    /**
     * Which built-in form this is: its own key for a default form, or the key
     * it was copied from for an event's copy. Compare against KEY_* with this,
     * never with `key`, so an event's copy behaves exactly like the default.
     */
    public function kind(): string
    {
        return $this->base_key ?? $this->key;
    }

    /** The default form of a kind and every event's copy of it. */
    public function scopeOfKind(Builder $query, string $kind): Builder
    {
        return $query->where(fn ($q) => $q->where('key', $kind)->orWhere('base_key', $kind));
    }

    /** The default forms only — the ones listed under Admin → Forms. */
    public function scopeDefaults(Builder $query): Builder
    {
        return $query->whereNull('event_id');
    }

    /** The form $event uses for $kind: its own copy if it has one, else the default. */
    public static function forEvent(Event $event, string $kind): ?self
    {
        return static::query()
            ->where('event_id', $event->id)
            ->where('base_key', $kind)
            ->first()
            ?? static::query()->defaults()->where('key', $kind)->first();
    }

    /**
     * Give $event its own copy of the $kind form.
     *
     * Without $fields the copy starts from the default's current questions.
     * With $fields — questions composed in the admin before the event was
     * saved — the copy is built from those instead. Either way, slugs, option
     * values and system fields of questions taken from the default are kept
     * as they are (from the server's copy, never the client's), and any system
     * question missing from $fields is put back, so the copy always validates
     * and maps answers exactly like the default.
     *
     * Returns the existing copy if there already is one.
     */
    public static function copyForEvent(Event $event, string $kind, ?array $fields = null): self
    {
        $existing = static::query()
            ->where('event_id', $event->id)
            ->where('base_key', $kind)
            ->first();

        if ($existing) {
            return $existing;
        }

        $default = static::query()->defaults()->where('key', $kind)->firstOrFail();
        $default->load(['fields.options' => fn ($q) => $q->where('is_active', true)]);

        return DB::transaction(function () use ($event, $kind, $default, $fields) {
            $copy = static::create([
                'key' => "{$kind}-e{$event->id}",
                'event_id' => $event->id,
                'base_key' => $kind,
                'title' => $default->title,
                'description' => $default->description,
                'success_title' => $default->success_title,
                'success_body' => $default->success_body,
            ]);

            if ($fields === null) {
                foreach ($default->fields as $field) {
                    $newField = $copy->fields()->create($field->only([
                        'slug', 'label', 'help_text', 'placeholder', 'type', 'step',
                        'position', 'is_required', 'allows_other', 'is_system', 'maps_to', 'accept',
                    ]));

                    foreach ($field->options as $option) {
                        $newField->options()->create($option->only([
                            'value', 'label', 'position', 'is_active',
                        ]));
                    }
                }

                return $copy;
            }

            $fromDefault = $default->fields->keyBy('slug');
            $usedSlugs = [];
            $positions = [];

            $add = function (array $data, ?FormField $base) use ($copy, &$usedSlugs, &$positions) {
                $step = (int) ($data['step'] ?? $base?->step ?? 1);
                $positions[$step] = ($positions[$step] ?? -1) + 1;

                $slug = $base?->slug ?? static::freeSlug($data['label'], $usedSlugs);
                $usedSlugs[] = $slug;

                $field = $copy->fields()->create([
                    'slug' => $slug,
                    'label' => $data['label'],
                    'help_text' => $data['help_text'] ?? null,
                    'placeholder' => $data['placeholder'] ?? null,
                    // A system question keeps its type: the site reads its answer.
                    'type' => $base?->is_system ? $base->type : $data['type'],
                    'step' => $step,
                    'position' => $positions[$step],
                    'is_required' => $base?->is_system ? $base->is_required : (bool) ($data['is_required'] ?? false),
                    'allows_other' => (bool) ($data['allows_other'] ?? false),
                    'is_system' => (bool) $base?->is_system,
                    'maps_to' => $base?->maps_to,
                    'accept' => $data['accept'] ?? $base?->accept,
                ]);

                if ($field->isChoice()) {
                    $known = $base ? $base->options->pluck('value')->all() : [];
                    $usedValues = [];

                    foreach (array_values($data['options'] ?? []) as $i => $option) {
                        $value = in_array($option['value'] ?? null, $known, true)
                            ? $option['value']
                            : static::freeSlug($option['label'], $usedValues);
                        $usedValues[] = $value;

                        $field->options()->create([
                            'value' => $value,
                            'label' => $option['label'],
                            'position' => $i,
                            'is_active' => true,
                        ]);
                    }
                }
            };

            foreach ($fields as $data) {
                $base = isset($data['slug']) ? $fromDefault->get($data['slug']) : null;
                if ($base && in_array($base->slug, $usedSlugs, true)) {
                    $base = null; // the same default question sent twice: treat the repeat as new
                }
                $add($data, $base);
            }

            // System questions cannot be removed: put back any that were left out.
            foreach ($default->fields->where('is_system', true) as $system) {
                if (! in_array($system->slug, $usedSlugs, true)) {
                    $add([
                        ...$system->only(['label', 'help_text', 'placeholder', 'type', 'step', 'allows_other', 'accept']),
                        'options' => $system->options->map->only(['value', 'label'])->all(),
                    ], $system);
                }
            }

            return $copy;
        });
    }

    /** A slug from $label that is not in $taken. */
    protected static function freeSlug(string $label, array $taken): string
    {
        $base = Str::limit(Str::slug($label, '_') ?: 'question', 70, '');
        $slug = $base;
        $i = 2;

        while (in_array($slug, $taken, true)) {
            $slug = "{$base}_{$i}";
            $i++;
        }

        return $slug;
    }
}
