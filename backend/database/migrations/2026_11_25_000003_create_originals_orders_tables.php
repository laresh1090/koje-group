<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Bespoke outfit orders.
 *
 * Payment and delivery are arranged offline, so an order is a request: the team
 * reviews the measurements, contacts the customer with the final price, and
 * moves the order through its statuses by hand.
 *
 * The outfit and fabric are SNAPSHOTTED (name, price, currency) because both
 * can be edited or retired after the order is placed, and the order must keep
 * saying what was actually asked for and at what price.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('originals_orders', function (Blueprint $table) {
            $table->id();
            $table->string('reference', 16)->unique();

            // Null when ordered as a guest. If the account is later deleted the
            // order stays (it is a business record) and just loses the link.
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();

            $table->foreignId('originals_outfit_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('originals_fabric_id')->nullable()->constrained()->nullOnDelete();
            $table->string('outfit_name');
            $table->string('fabric_name');
            $table->decimal('fabric_price', 12, 2);
            $table->char('currency', 3)->default('NGN');

            // Customer
            $table->string('name');
            $table->string('email');
            $table->string('phone', 40);
            $table->string('city', 120)->nullable();
            $table->string('contact_by', 10)->default('whatsapp');   // whatsapp | call | email

            // Request
            $table->date('needed_by')->nullable();
            $table->text('notes')->nullable();

            // Measurements: enter | upload | fitting
            $table->string('measurement_method', 10);
            $table->string('unit', 2)->nullable();                     // cm | in
            $table->json('measurements')->nullable();                  // {key: value}
            $table->json('custom_measurements')->nullable();           // [{name, value}]
            $table->text('pasted_measurements')->nullable();
            $table->string('fitting_type', 10)->nullable();            // in-person | video
            $table->date('fitting_date')->nullable();

            // Admin workflow
            $table->string('status', 20)->default('received');
            $table->text('admin_notes')->nullable();

            $table->timestamps();

            $table->index(['status', 'created_at']);
        });

        Schema::create('originals_order_files', function (Blueprint $table) {
            $table->id();
            $table->foreignId('originals_order_id')->constrained()->cascadeOnDelete();
            // Private disk: these are photos of people's measurement sheets.
            $table->string('path');
            $table->string('original_name', 200);
            $table->string('mime', 100)->nullable();
            $table->unsignedInteger('size')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('originals_order_files');
        Schema::dropIfExists('originals_orders');
    }
};
