<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Per-event toggles for the supporter features.
     *
     * Donations default ON (every event should be supportable unless the admin
     * says otherwise); volunteering defaults OFF (most events do not need it).
     *
     * Both must also be added to Event::$fillable and cast, or they silently
     * fail to save through the admin form.
     */
    public function up(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->boolean('donations_enabled')->default(true)->after('is_published');
            $table->boolean('volunteers_enabled')->default(false)->after('donations_enabled');
        });
    }

    public function down(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->dropColumn(['donations_enabled', 'volunteers_enabled']);
        });
    }
};
