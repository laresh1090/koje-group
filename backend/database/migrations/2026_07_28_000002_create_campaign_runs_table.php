<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // One row per send attempt of a campaign. A one-shot campaign has a
        // single run; a recurring one accumulates a run per cycle, which is what
        // gives per-cycle history (sent/failed counts) instead of one running total.
        Schema::create('campaign_runs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('campaign_id')->constrained()->cascadeOnDelete();
            $table->string('status', 20)->default('queued'); // queued | sending | sent | failed
            $table->timestamp('scheduled_for')->nullable();   // the occurrence this run covers
            $table->unsignedInteger('recipient_count')->default(0);
            $table->unsignedInteger('sent_count')->default(0);
            $table->unsignedInteger('failed_count')->default(0);
            $table->timestamp('started_at')->nullable();
            $table->timestamp('sent_at')->nullable();
            $table->timestamps();

            $table->index(['campaign_id', 'status']);

            // A recurring campaign must not produce two runs for the same
            // occurrence, even if the sweep overlaps itself.
            $table->unique(['campaign_id', 'scheduled_for']);
        });

        // Per-recipient outcome within one run. Separate from campaign_recipients
        // (the audience list) so the same person can be mailed on every cycle —
        // campaign_recipients is unique per (campaign, email), which is correct
        // for the audience but would block a recurring send.
        Schema::create('campaign_run_recipients', function (Blueprint $table) {
            $table->id();
            $table->foreignId('campaign_run_id')->constrained()->cascadeOnDelete();
            $table->string('email');
            $table->string('name')->nullable();
            $table->string('status', 20)->default('pending'); // pending | sent | failed
            $table->timestamp('sent_at')->nullable();
            $table->string('error')->nullable();
            $table->timestamps();

            $table->unique(['campaign_run_id', 'email']);
            $table->index(['campaign_run_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('campaign_run_recipients');
        Schema::dropIfExists('campaign_runs');
    }
};
