<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Per-event override of a lifecycle touch's schedule. A row exists only when
     * an event customises that touch; otherwise the global default applies.
     */
    public function up(): void
    {
        Schema::create('event_schedule_overrides', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained()->cascadeOnDelete();
            $table->string('type', 40); // reminder_week | reminder_day | day_of | thank_you
            $table->boolean('enabled')->default(true);
            $table->unsignedSmallInteger('offset_days')->default(0);
            $table->string('offset_direction', 6)->default('before'); // before | after
            $table->time('time_of_day')->default('09:00:00');
            $table->timestamps();

            $table->unique(['event_id', 'type']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('event_schedule_overrides');
    }
};
