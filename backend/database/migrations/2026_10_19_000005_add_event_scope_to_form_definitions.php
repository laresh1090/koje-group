<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Lets one event carry its own copy of the guest registration or vendor form.
 *
 * A per-event copy is an ordinary form row with `event_id` set and `base_key`
 * naming the default it was copied from. Its own `key` stays unique (e.g.
 * "event_registration-e12"), so the builder and route binding work unchanged.
 * Events without a copy keep using the default form.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('form_definitions', function (Blueprint $table) {
            $table->foreignId('event_id')->nullable()->after('key')
                ->constrained()->cascadeOnDelete();
            $table->string('base_key', 60)->nullable()->after('event_id');

            $table->unique(['event_id', 'base_key']);
        });
    }

    public function down(): void
    {
        Schema::table('form_definitions', function (Blueprint $table) {
            $table->dropUnique(['event_id', 'base_key']);
            $table->dropConstrainedForeignId('event_id');
            $table->dropColumn('base_key');
        });
    }
};
