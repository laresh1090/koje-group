<?php

use App\Models\EventEmailLog;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Global default schedule for each lifecycle touch. One row per email type.
     * Per-event overrides live in event_schedule_overrides and win over these.
     */
    public function up(): void
    {
        Schema::create('email_schedule_settings', function (Blueprint $table) {
            $table->id();
            $table->string('type', 40)->unique(); // reminder_week | reminder_day | day_of | thank_you
            $table->boolean('enabled')->default(true);
            $table->unsignedSmallInteger('offset_days')->default(0);
            $table->string('offset_direction', 6)->default('before'); // before | after
            $table->time('time_of_day')->default('09:00:00');
            $table->timestamps();
        });

        // Seed with the current hardcoded cadence so behaviour is unchanged.
        $now = now();
        DB::table('email_schedule_settings')->insert([
            [
                'type' => EventEmailLog::TYPE_REMINDER_WEEK,
                'enabled' => true, 'offset_days' => 7, 'offset_direction' => 'before',
                'time_of_day' => '09:00:00', 'created_at' => $now, 'updated_at' => $now,
            ],
            [
                'type' => EventEmailLog::TYPE_REMINDER_DAY,
                'enabled' => true, 'offset_days' => 1, 'offset_direction' => 'before',
                'time_of_day' => '09:00:00', 'created_at' => $now, 'updated_at' => $now,
            ],
            [
                'type' => EventEmailLog::TYPE_DAY_OF,
                'enabled' => true, 'offset_days' => 0, 'offset_direction' => 'before',
                'time_of_day' => '08:00:00', 'created_at' => $now, 'updated_at' => $now,
            ],
            [
                'type' => EventEmailLog::TYPE_THANK_YOU,
                'enabled' => true, 'offset_days' => 1, 'offset_direction' => 'after',
                'time_of_day' => '10:00:00', 'created_at' => $now, 'updated_at' => $now,
            ],
        ]);
    }

    public function down(): void
    {
        Schema::dropIfExists('email_schedule_settings');
    }
};
