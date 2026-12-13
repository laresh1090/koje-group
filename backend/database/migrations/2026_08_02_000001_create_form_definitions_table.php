<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Admin-editable form definitions — the "Google Forms" layer.
 *
 * A definition is a named form (the donor questionnaire, the volunteer
 * application). Its fields and options live in the two tables that follow and
 * are edited in the admin, so changing a question no longer means a code change
 * and a deploy.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('form_definitions', function (Blueprint $table) {
            $table->id();

            // Stable identifier the code looks the form up by. Never editable in
            // the admin: the questionnaire and volunteer flows resolve their form
            // through this key, so renaming it would break both pages.
            $table->string('key', 60)->unique();

            $table->string('title');
            $table->text('description')->nullable();

            // Shown on the final wizard step, after a successful submit.
            $table->string('success_title')->default('Thank you');
            $table->text('success_body')->nullable();

            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('form_definitions');
    }
};
