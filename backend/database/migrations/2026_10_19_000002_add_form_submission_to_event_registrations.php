<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Links a registration to the answers given on the (admin-editable)
 * registration form. Nullable: registrations made before the form existed
 * have no answers beyond the columns on the row itself.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('event_registrations', function (Blueprint $table) {
            if (! Schema::hasColumn('event_registrations', 'form_submission_id')) {
                $table->foreignId('form_submission_id')->nullable()
                    ->constrained('form_submissions')->nullOnDelete();
            }
        });
    }

    public function down(): void
    {
        Schema::table('event_registrations', function (Blueprint $table) {
            if (Schema::hasColumn('event_registrations', 'form_submission_id')) {
                $table->dropConstrainedForeignId('form_submission_id');
            }
        });
    }
};
