<?php

use App\Models\Event;
use App\Models\User;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Volunteer applications, event-specific or general.
     *
     * Same shape as event_registrations and event_donations: nullable user_id,
     * email as the durable join key. Volunteering is NOT a user role — one person
     * can be a donor, a volunteer and an attendee at once, which a single
     * users.role string cannot express.
     */
    public function up(): void
    {
        Schema::create('volunteer_applications', function (Blueprint $table) {
            $table->id();

            // Null = general volunteering, not tied to one event.
            $table->foreignIdFor(Event::class)->nullable()->constrained()->cascadeOnDelete();
            $table->foreignIdFor(User::class)->nullable()->constrained()->nullOnDelete();

            $table->string('name');
            $table->string('email')->index();
            $table->string('phone')->nullable();

            $table->string('availability')->nullable();
            $table->json('skills')->nullable();
            $table->text('motivation')->nullable();

            $table->string('status', 20)->default('pending'); // pending | accepted | declined

            $table->timestamps();

            // One application per person per event. NULL event_id values are
            // treated as distinct by MySQL, so this does not constrain general
            // applications — the controller guards that case separately.
            $table->unique(['event_id', 'email']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('volunteer_applications');
    }
};
