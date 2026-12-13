<?php

use App\Models\DonationAccount;
use App\Models\Event;
use App\Models\User;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * A donation pledged towards one event.
     *
     * Mirrors event_registrations: a nullable user_id plus name/email, so people
     * can give without an account and the row still links to one if it exists.
     * email is the join key that later lets a claimed account back-fill every
     * donation, questionnaire and application that person submitted.
     */
    public function up(): void
    {
        Schema::create('event_donations', function (Blueprint $table) {
            $table->id();
            $table->foreignIdFor(Event::class)->constrained()->cascadeOnDelete();
            $table->foreignIdFor(User::class)->nullable()->constrained()->nullOnDelete();

            $table->string('name');
            $table->string('email')->index();
            $table->string('phone')->nullable();

            // SELF-REPORTED. No payment gateway is involved: the donor types what
            // they say they sent. Never present a sum of these as revenue —
            // status must be moved to `confirmed` by an admin who saw it land.
            $table->decimal('pledged_amount', 12, 2)->nullable();

            // Required whenever an amount is given. With both NGN and USD in play
            // an amount alone is meaningless, and totals must be grouped by
            // currency rather than added together.
            $table->string('currency', 3)->nullable();

            $table->foreignIdFor(DonationAccount::class)->nullable()->constrained()->nullOnDelete();

            $table->string('reference')->nullable();
            $table->text('message')->nullable();

            $table->string('status', 20)->default('pledged'); // pledged | confirmed | void

            // Claim flags for the follow-up emails, written before the mail is
            // queued so a retry cannot send twice.
            $table->timestamp('questionnaire_invited_at')->nullable();
            $table->timestamp('account_invited_at')->nullable();

            $table->timestamps();

            $table->index(['event_id', 'status']);
        });

        // Deliberately NO unique (event_id, email): unlike registration, one
        // person may legitimately donate to the same event more than once.
    }

    public function down(): void
    {
        Schema::dropIfExists('event_donations');
    }
};
