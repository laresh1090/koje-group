<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * "What to Expect" bullet points, editable per event in the admin.
     * Nullable so existing events keep working until they are edited.
     */
    public function up(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->json('expectations')->nullable()->after('description');
        });
    }

    public function down(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->dropColumn('expectations');
        });
    }
};
