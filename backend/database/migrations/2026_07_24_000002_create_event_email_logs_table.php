<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Tracks each lifecycle email sent to a registrant so the scheduled sender
     * is idempotent per (registration, email type). Replaces the single
     * followup_email_sent_at flag with a proper multi-touch log.
     */
    public function up(): void
    {
        Schema::create('event_email_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_registration_id')->constrained()->cascadeOnDelete();
            $table->string('type', 40); // reminder_week | reminder_day | day_of | thank_you
            $table->timestamp('sent_at');
            $table->timestamps();

            // One send per (registration, type) — the idempotency guarantee.
            $table->unique(['event_registration_id', 'type']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('event_email_logs');
    }
};
