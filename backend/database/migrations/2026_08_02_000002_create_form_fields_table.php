<?php

use App\Models\FormDefinition;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * One question on an admin-editable form.
 *
 * `slug` is the answer key: it is what gets written into the submission and
 * what the CSV column is titled by. It is set once at creation and then locked
 * in the admin, because editing it would orphan every answer already stored
 * under the old value.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('form_fields', function (Blueprint $table) {
            $table->id();
            $table->foreignIdFor(FormDefinition::class)->constrained()->cascadeOnDelete();

            $table->string('slug', 80);
            $table->string('label');
            $table->text('help_text')->nullable();
            $table->string('placeholder')->nullable();

            // text | textarea | email | tel | number | date | select | radio |
            // checkbox | country. Kept as a string rather than a DB enum so a new
            // type ships as a code change without a migration.
            $table->string('type', 30);

            // Which wizard step this question appears on. Steps are derived from
            // the distinct values here, so there is no separate steps table to
            // keep in sync.
            $table->unsignedSmallInteger('step')->default(1);
            $table->unsignedSmallInteger('position')->default(0);

            $table->boolean('is_required')->default(false);

            // Free-text escape hatch for choice fields: renders an "Other" option
            // with a text box beside it.
            $table->boolean('allows_other')->default(false);

            // Locks the row against deletion in the builder. Set on questions the
            // application itself reads — full name, email — where removing the
            // field would break registration linking or the confirmation email.
            $table->boolean('is_system')->default(false);

            // Where a system field's answer is copied to on the submission's own
            // table (e.g. "email"). Null for ordinary questions, whose answers
            // live only in form_submission_answers.
            $table->string('maps_to', 40)->nullable();

            $table->timestamps();

            // Answers are addressed by slug within a form, so it must be unique
            // there — this is what makes the answer key unambiguous.
            $table->unique(['form_definition_id', 'slug']);
            $table->index(['form_definition_id', 'step', 'position']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('form_fields');
    }
};
