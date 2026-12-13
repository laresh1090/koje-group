<?php

use App\Models\Event;
use App\Models\User;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Donor follow-up questionnaire responses.
     *
     * donation_id is NULLABLE on purpose: the form is reachable from the footer,
     * so someone who transferred money and found it later can still answer
     * without us being able to match a specific donation row. They pick the event
     * from a dropdown instead, and email keeps the records reconcilable.
     */
    public function up(): void
    {
        Schema::create('donation_questionnaires', function (Blueprint $table) {
            $table->id();

            // Named donation_id, not the event_donation_id that foreignIdFor()
            // would infer from the model name — the shorter name reads better on
            // a table that is already about donations.
            $table->foreignId('donation_id')->nullable()
                ->constrained('event_donations')->nullOnDelete();

            $table->foreignIdFor(Event::class)->nullable()->constrained()->nullOnDelete();
            $table->foreignIdFor(User::class)->nullable()->constrained()->nullOnDelete();

            // Q1
            $table->string('full_name');
            $table->string('organization')->nullable();
            $table->string('profession')->nullable();

            // Not one of the seven questions, but required to link a response to
            // the donor across tables — see the email-as-join-key decision.
            $table->string('email')->index();

            // Q2
            $table->string('country');
            $table->string('city')->nullable();

            // Q4 — short answer
            $table->text('success_definition')->nullable();

            // Q6 — yes | no | maybe. A `yes` also subscribes to the newsletter.
            $table->string('wants_updates', 20)->nullable();

            // Q3, Q5, Q7 plus their "Other" free text. JSON so rewording an
            // option is a config edit rather than a migration; see
            // config/questionnaire.php.
            $table->json('answers')->nullable();

            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('donation_questionnaires');
    }
};
