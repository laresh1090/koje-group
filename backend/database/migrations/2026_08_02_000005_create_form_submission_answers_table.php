<?php

use App\Models\FormField;
use App\Models\FormSubmission;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * One answer to one question.
 *
 * A row per answer rather than a JSON blob on the submission, so the admin can
 * filter by "everyone who picked mentorship" with a plain where clause, and so
 * an answer survives its question being reordered or renamed.
 *
 * `field_slug` and `field_label` are copied in at submit time. They are the
 * historical record: if the admin later edits the wording of a question, past
 * responses still show the words their author actually answered.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('form_submission_answers', function (Blueprint $table) {
            $table->id();
            $table->foreignIdFor(FormSubmission::class)->constrained()->cascadeOnDelete();

            // Nulled, not cascaded: deleting a question in the builder must not
            // silently delete the answers people already gave to it.
            $table->foreignIdFor(FormField::class)->nullable()->constrained()->nullOnDelete();

            $table->string('field_slug', 80);
            $table->string('field_label');
            $table->string('field_type', 30);

            // Single-value answers (text, radio, select, date...).
            $table->text('value')->nullable();

            // Checkbox answers, as a list of option values.
            $table->json('values')->nullable();

            // The free text typed beside an "Other" choice.
            $table->text('other_value')->nullable();

            $table->timestamps();

            $table->index(['form_submission_id', 'field_slug']);
            $table->index('field_slug');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('form_submission_answers');
    }
};
