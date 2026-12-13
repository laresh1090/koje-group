<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Gives an event a registration window, and indexes the columns the public
 * event list filters on.
 *
 * Two separate switches, because they answer different questions:
 *
 *   registrations_closed    — "do we want more sign-ups?" An admin decision,
 *                             independent of the date. Lets the team close
 *                             early (catering booked) or reopen after a
 *                             drop-out, neither of which a date can express.
 *   registration_closes_at  — "stop automatically at this moment." The common
 *                             case is sign-ups closing the day before, while
 *                             the event page stays live and normal.
 *
 * Whether the event has already happened is deliberately NOT a column: it is
 * derived from ends_at/starts_at. A stored flag would need a cron to flip it
 * and would be wrong for up to an hour; a derived check is always right.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->boolean('registrations_closed')
                ->default(false)
                ->after('capacity');

            $table->dateTime('registration_closes_at')
                ->nullable()
                ->after('registrations_closed');
        });

        Schema::table('events', function (Blueprint $table) {
            // The public list filters on is_published and orders/filters by
            // starts_at on every page load; only `slug` was indexed before, so
            // that scan read the whole table.
            $table->index(['is_published', 'starts_at']);
        });
    }

    public function down(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->dropIndex(['is_published', 'starts_at']);
            $table->dropColumn(['registrations_closed', 'registration_closes_at']);
        });
    }
};
