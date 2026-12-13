<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Lets someone give to Koje Group itself, not only to one edition.
 *
 * Giving was modelled as "a donation towards an event" and event_id was NOT
 * NULL, so a general gift had nowhere to go. Making the column nullable keeps
 * every existing row and every per-event report exactly as it is — a general
 * donation is simply one with no event attached.
 *
 * The foreign key has to be dropped and re-added: changing nullability alone
 * leaves the constraint pointing at the old column definition on MySQL.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('event_donations', function (Blueprint $table) {
            $table->dropForeign(['event_id']);
        });

        Schema::table('event_donations', function (Blueprint $table) {
            $table->foreignId('event_id')->nullable()->change();
        });

        Schema::table('event_donations', function (Blueprint $table) {
            $table->foreign('event_id')->references('id')->on('events')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        // Rows with no event cannot exist under the old shape. Removing them is
        // the only way back, so they go rather than blocking the rollback.
        DB::table('event_donations')->whereNull('event_id')->delete();

        Schema::table('event_donations', function (Blueprint $table) {
            $table->dropForeign(['event_id']);
        });

        Schema::table('event_donations', function (Blueprint $table) {
            $table->foreignId('event_id')->nullable(false)->change();
        });

        Schema::table('event_donations', function (Blueprint $table) {
            $table->foreign('event_id')->references('id')->on('events')->cascadeOnDelete();
        });
    }
};
