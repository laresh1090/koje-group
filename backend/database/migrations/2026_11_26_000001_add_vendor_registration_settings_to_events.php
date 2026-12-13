<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Pop-up market vendor sign-ups, two more settings per event:
 *
 *   vendor_registration_closes_at — stop vendor sign-ups automatically at this
 *       moment, like registration_closes_at does for guests. Vendors usually
 *       need to close days before the market so the team can plan stalls.
 *   vendor_success_title / vendor_success_body — the pop-up a vendor sees
 *       after signing up. Blank falls back to the vendor form's wording.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->dateTime('vendor_registration_closes_at')->nullable()->after('vendor_registrations_closed');
            $table->string('vendor_success_title')->nullable()->after('vendor_registration_closes_at');
            $table->text('vendor_success_body')->nullable()->after('vendor_success_title');
        });
    }

    public function down(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->dropColumn(['vendor_registration_closes_at', 'vendor_success_title', 'vendor_success_body']);
        });
    }
};
