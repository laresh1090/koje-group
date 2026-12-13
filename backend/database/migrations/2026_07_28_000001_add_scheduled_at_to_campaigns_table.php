<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('campaigns', function (Blueprint $table) {
            // When set, the campaign is dispatched by campaigns:dispatch-due at
            // or after this moment instead of by an admin pressing Send.
            $table->timestamp('scheduled_at')->nullable()->after('status');

            // The due-campaign sweep filters on (status, scheduled_at).
            $table->index(['status', 'scheduled_at']);
        });
    }

    public function down(): void
    {
        Schema::table('campaigns', function (Blueprint $table) {
            $table->dropIndex(['status', 'scheduled_at']);
            $table->dropColumn('scheduled_at');
        });
    }
};
