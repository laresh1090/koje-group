<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * One vendor fee per pop-up market. Every selected vendor pays this amount,
 * so it is set once on the event rather than per vendor.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->decimal('vendor_fee', 12, 2)->nullable()->after('vendor_registrations_closed');
        });
    }

    public function down(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->dropColumn('vendor_fee');
        });
    }
};
