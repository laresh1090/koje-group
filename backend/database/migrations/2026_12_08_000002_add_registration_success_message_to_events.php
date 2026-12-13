<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * The pop-up a guest sees after registering, set per event — the guest
 * counterpart of vendor_success_title / vendor_success_body. Blank falls back
 * to the registration form's own wording.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->string('registration_success_title')->nullable()->after('registration_closes_at');
            $table->text('registration_success_body')->nullable()->after('registration_success_title');
        });
    }

    public function down(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->dropColumn(['registration_success_title', 'registration_success_body']);
        });
    }
};
