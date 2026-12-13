<?php

use App\Models\Event;
use App\Models\FormDefinition;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Per-event opt-in for a form, as data rather than a column.
 *
 * `events.volunteers_enabled` is the older shape of this idea: one boolean
 * column per form. That works until form three, at which point every new form
 * costs a migration, a fillable entry, a cast, a resource field, a request
 * rule and an admin checkbox. This table replaces that with one row per
 * (event, form).
 *
 * Absent row means "not enabled", so an event opts in explicitly and no
 * backfill is needed. volunteers_enabled is deliberately left in place and
 * still honoured — see EventFormSetting::enabledFor().
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('event_form_settings', function (Blueprint $table) {
            $table->id();

            $table->foreignIdFor(Event::class)->constrained()->cascadeOnDelete();
            $table->foreignIdFor(FormDefinition::class)->constrained()->cascadeOnDelete();

            $table->boolean('is_enabled')->default(false);

            $table->timestamps();

            // One setting per form per event, and the lookup index in one.
            $table->unique(['event_id', 'form_definition_id'], 'event_form_settings_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('event_form_settings');
    }
};
