<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * "File upload" questions.
 *
 * A file is uploaded on its own first (form_uploads, holding a random token)
 * and the form then submits that token as the answer — so form submission
 * stays plain JSON and every existing validation path is unchanged. Uploads
 * that are never submitted are pruned daily.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('form_fields', function (Blueprint $table) {
            // images | documents | both — only used by file questions.
            $table->string('accept', 20)->nullable()->after('allows_other');
        });

        Schema::create('form_uploads', function (Blueprint $table) {
            $table->id();
            $table->string('token', 64)->unique();
            $table->foreignId('form_field_id')->constrained()->cascadeOnDelete();
            $table->foreignId('form_submission_id')->nullable()->constrained()->nullOnDelete();
            $table->string('path');
            $table->string('original_name');
            $table->string('mime', 120)->nullable();
            $table->unsignedInteger('size');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('form_uploads');
        Schema::table('form_fields', function (Blueprint $table) {
            $table->dropColumn('accept');
        });
    }
};
