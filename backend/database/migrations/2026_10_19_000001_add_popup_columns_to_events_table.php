<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Normal events versus pop-up markets.
 *
 * A pop-up market registers two kinds of people: guests (the normal flow) and
 * vendors, who fill in their own form, are hand-picked by the team, and then
 * pay the fee set for them on the event's own payment page.
 *
 * Additive only: every existing event becomes a "normal" event and behaves
 * exactly as before.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('events', function (Blueprint $table) {
            if (! Schema::hasColumn('events', 'event_type')) {
                $table->string('event_type', 20)->default('normal')->after('slug');
            }

            // Stops new vendor sign-ups without touching guest registration.
            if (! Schema::hasColumn('events', 'vendor_registrations_closed')) {
                $table->boolean('vendor_registrations_closed')->default(false);
            }
        });
    }

    public function down(): void
    {
        Schema::table('events', function (Blueprint $table) {
            foreach (['event_type', 'vendor_registrations_closed'] as $column) {
                if (Schema::hasColumn('events', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
