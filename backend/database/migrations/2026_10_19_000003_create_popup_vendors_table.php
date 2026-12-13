<?php

use App\Models\Event;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Vendors the team has SELECTED for a pop-up market.
 *
 * This list is what the event's payment page checks: a brand name and email
 * pair can pay only while a row here matches it with is_selected = true. Taking
 * someone off the list flips is_selected rather than deleting the row, so a
 * vendor who already paid never loses their payment record.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('popup_vendors', function (Blueprint $table) {
            $table->id();
            $table->foreignIdFor(Event::class)->constrained()->cascadeOnDelete();

            // The vendor-form response this selection came from. Null for a
            // vendor the admin added by hand.
            $table->foreignId('form_submission_id')->nullable()
                ->constrained('form_submissions')->nullOnDelete();

            $table->string('brand_name');
            // Lowercased, whitespace-collapsed brand name. What the payment page
            // matches on, so "Ada  Candles" and "ada candles" are the same brand.
            $table->string('brand_key');
            $table->string('contact_name')->nullable();
            $table->string('email');
            $table->string('phone', 50)->nullable();

            // What THIS vendor pays, in naira, set when they are selected and
            // editable afterwards. Null or zero means free. Per vendor rather
            // than per event, so different stalls or deals can be priced apart.
            $table->decimal('fee', 12, 2)->nullable();

            $table->boolean('is_selected')->default(true);
            $table->dateTime('selected_at')->nullable();

            // Set only from a VERIFIED payment.
            $table->dateTime('paid_at')->nullable();
            $table->decimal('amount_paid', 12, 2)->nullable();

            $table->timestamps();

            $table->unique(['event_id', 'brand_key', 'email']);
            $table->index(['event_id', 'is_selected']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('popup_vendors');
    }
};
