<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('campaigns', function (Blueprint $table) {
            // none = one-shot (the existing behaviour). Anything else makes the
            // campaign a template that re-sends on a cadence.
            $table->string('recurrence', 20)->default('none')->after('audience');

            // Wall-clock time of day the cadence fires, e.g. "09:00:00".
            $table->time('recurrence_time')->nullable()->after('recurrence');

            // weekly: 0-6 (Sun-Sat). monthly: 1-28.
            $table->unsignedTinyInteger('recurrence_weekday')->nullable()->after('recurrence_time');
            $table->unsignedTinyInteger('recurrence_day_of_month')->nullable()->after('recurrence_weekday');

            // Optional stop conditions. Null on both = runs until paused.
            $table->timestamp('recurrence_ends_at')->nullable()->after('recurrence_day_of_month');
            $table->unsignedInteger('max_runs')->nullable()->after('recurrence_ends_at');
            $table->unsignedInteger('runs_count')->default(0)->after('max_runs');

            // A recurring campaign is paused rather than deleted when an admin
            // wants it to stop but keep its history.
            $table->boolean('is_paused')->default(false)->after('runs_count');
        });
    }

    public function down(): void
    {
        Schema::table('campaigns', function (Blueprint $table) {
            $table->dropColumn([
                'recurrence',
                'recurrence_time',
                'recurrence_weekday',
                'recurrence_day_of_month',
                'recurrence_ends_at',
                'max_runs',
                'runs_count',
                'is_paused',
            ]);
        });
    }
};
