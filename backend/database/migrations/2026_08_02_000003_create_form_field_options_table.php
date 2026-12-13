<?php

use App\Models\FormField;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * A choice on a select / radio / checkbox field.
 *
 * Options are soft-retired rather than deleted (see `is_active`): a stored
 * answer references an option by value, and hard-deleting the row would leave
 * historic submissions rendering a bare slug with no label.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('form_field_options', function (Blueprint $table) {
            $table->id();
            $table->foreignIdFor(FormField::class)->constrained()->cascadeOnDelete();

            // What is stored in the answer. Locked after creation, same reason as
            // FormField::slug.
            $table->string('value', 80);

            // What the visitor reads. Freely editable — relabelling an option
            // updates every past submission's display without touching the data.
            $table->string('label');

            $table->unsignedSmallInteger('position')->default(0);
            $table->boolean('is_active')->default(true);

            $table->timestamps();

            $table->unique(['form_field_id', 'value']);
            $table->index(['form_field_id', 'position']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('form_field_options');
    }
};
