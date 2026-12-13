<?php

use App\Models\Event;
use App\Models\FormDefinition;
use App\Models\User;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * One completed response to a form definition.
 *
 * `full_name` and `email` are denormalised out of the answers on purpose: the
 * SupporterAccountLinker matches supporters by lowercased email, the admin list
 * sorts and searches on both, and neither can be done efficiently against
 * answer rows. FormField::maps_to is what copies them across on submit.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('form_submissions', function (Blueprint $table) {
            $table->id();
            $table->foreignIdFor(FormDefinition::class)->constrained()->cascadeOnDelete();

            // The event the response relates to, when one was chosen. Nulled
            // rather than cascaded so deleting an event never destroys the
            // responses it collected.
            $table->foreignIdFor(Event::class)->nullable()->constrained()->nullOnDelete();
            $table->foreignIdFor(User::class)->nullable()->constrained()->nullOnDelete();

            // Set when the response followed a specific donation.
            $table->foreignId('donation_id')->nullable()
                ->constrained('event_donations')->nullOnDelete();

            $table->string('full_name')->nullable();
            $table->string('email')->nullable()->index();

            // Volunteer applications are triaged; questionnaires ignore this.
            $table->string('status', 20)->default('pending');

            $table->timestamps();

            $table->index(['form_definition_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('form_submissions');
    }
};
