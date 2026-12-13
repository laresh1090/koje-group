<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Whether one event accepts submissions for one form.
 *
 * A missing row means not enabled, so enabling is always explicit.
 */
class EventFormSetting extends Model
{
    protected $fillable = [
        'event_id',
        'form_definition_id',
        'is_enabled',
    ];

    protected function casts(): array
    {
        return [
            'is_enabled' => 'boolean',
        ];
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function form(): BelongsTo
    {
        return $this->belongsTo(FormDefinition::class, 'form_definition_id');
    }

    /**
     * Whether $event is accepting submissions for $form.
     *
     * Volunteering keeps answering from events.volunteers_enabled, which is
     * where that switch already lives and what the admin event form still
     * writes. Migrating it would mean backfilling live rows for no behavioural
     * gain; new forms use this table and only this table.
     */
    public static function enabledFor(Event $event, FormDefinition $form): bool
    {
        // Another event's copy of a form is never open here.
        if ($form->event_id !== null && $form->event_id !== $event->id) {
            return false;
        }

        if ($form->kind() === FormDefinition::KEY_VOLUNTEER) {
            return (bool) $event->volunteers_enabled;
        }

        // Pop-up vendor sign-ups follow the event's own type and switch.
        if ($form->kind() === FormDefinition::KEY_POPUP_VENDOR) {
            return $event->acceptsVendorRegistrations();
        }

        // Guest registration has its own endpoint, which also creates the
        // registration row and sends the confirmation. Never through here.
        if ($form->kind() === FormDefinition::KEY_EVENT_REGISTRATION) {
            return false;
        }

        return static::query()
            ->where('event_id', $event->id)
            ->where('form_definition_id', $form->id)
            ->where('is_enabled', true)
            ->exists();
    }
}
