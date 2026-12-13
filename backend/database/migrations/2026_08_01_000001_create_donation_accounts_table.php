<?php

use App\Models\Event;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Admin-managed receiving accounts shown in the "Support this event" modal.
     *
     * A table rather than config because the admin maintains these in the portal
     * (the same shape as email_schedule_settings), and because both NGN and USD
     * are supported — one text field could not hold several accounts, each with
     * its own currency and its own international-transfer details.
     */
    public function up(): void
    {
        Schema::create('donation_accounts', function (Blueprint $table) {
            $table->id();

            // Null = a global account offered on every event. A row scoped to an
            // event wins over the globals — see DonationAccountResolver.
            $table->foreignIdFor(Event::class)->nullable()->constrained()->cascadeOnDelete();

            $table->string('currency', 3); // NGN | USD — extensible by data entry
            $table->string('bank_name');
            $table->string('account_name');
            $table->string('account_number');

            // SWIFT/IBAN/routing. Free text: required for USD, unused for NGN.
            $table->text('extra_details')->nullable();
            $table->text('instructions')->nullable();

            // Retire an account without deleting the donations that reference it.
            $table->boolean('is_active')->default(true);
            $table->unsignedSmallInteger('sort_order')->default(0);

            $table->timestamps();

            $table->index(['event_id', 'is_active']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('donation_accounts');
    }
};
