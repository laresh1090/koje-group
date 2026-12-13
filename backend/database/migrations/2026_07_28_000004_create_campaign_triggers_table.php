<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // A rule that fires a campaign for an audience derived from app state,
        // rather than a fixed list. Timing reuses the offset/direction/time-of-day
        // vocabulary already established by email_schedule_settings.
        Schema::create('campaign_triggers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('campaign_id')->constrained()->cascadeOnDelete();

            // event_registration | newsletter_signup
            $table->string('type', 40);

            // Scopes an event_registration trigger to one event. Null = every
            // published event, each firing independently.
            $table->foreignId('event_id')->nullable()->constrained()->cascadeOnDelete();

            $table->unsignedSmallInteger('offset_days')->default(0);
            $table->string('offset_direction', 10)->default('before'); // before | after
            $table->time('time_of_day')->default('09:00:00');

            $table->boolean('enabled')->default(true);
            $table->timestamps();

            $table->index(['enabled', 'type']);
        });

        // Idempotency ledger: one row per (trigger, occurrence key). Claimed
        // before dispatch so overlapping sweeps cannot fire the same trigger
        // twice — the same ordering used by SendEventLifecycleEmails.
        Schema::create('campaign_trigger_fires', function (Blueprint $table) {
            $table->id();
            $table->foreignId('campaign_trigger_id')->constrained()->cascadeOnDelete();

            // Identifies the occurrence, e.g. "event:12" or "signups:2026-07-28".
            $table->string('fire_key');

            $table->foreignId('campaign_run_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamp('fired_at');
            $table->timestamps();

            $table->unique(['campaign_trigger_id', 'fire_key']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('campaign_trigger_fires');
        Schema::dropIfExists('campaign_triggers');
    }
};
