<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Koje Essentials discount codes and who used them. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('essentials_discounts', function (Blueprint $table) {
            $table->id();
            $table->string('code')->unique();               // stored upper-case
            $table->string('description')->nullable();     // staff-only reminder
            $table->string('type');                         // percent | fixed | free_delivery
            $table->decimal('value', 12, 2)->default(0);    // 10 = 10% or ₦10; unused for free_delivery
            $table->decimal('min_subtotal', 12, 2)->nullable();
            $table->timestamp('starts_at')->nullable();
            $table->timestamp('ends_at')->nullable();
            $table->unsignedInteger('max_uses')->nullable();
            $table->unsignedInteger('max_uses_per_email')->nullable();
            $table->boolean('first_order_only')->default(false);
            $table->unsignedInteger('uses')->default(0);    // paid orders only
            $table->string('applies_to')->default('all');   // all | men | women | categories
            $table->json('category_ids')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('essentials_discount_redemptions', function (Blueprint $table) {
            $table->id();
            // Short names: MySQL caps index names at 64 characters.
            $table->foreignId('essentials_discount_id')->constrained(indexName: 'ke_redemptions_discount_fk')->cascadeOnDelete();
            $table->foreignId('essentials_order_id')->constrained(indexName: 'ke_redemptions_order_fk')->cascadeOnDelete();
            $table->string('email');
            $table->decimal('amount', 12, 2);
            $table->timestamp('created_at')->nullable();
            $table->unique('essentials_order_id', 'ke_redemptions_order_unique');
            $table->index(['essentials_discount_id', 'email'], 'ke_redemptions_discount_email');
        });

        Schema::table('essentials_orders', function (Blueprint $table) {
            $table->foreignId('essentials_discount_id')->nullable()->after('delivery_fee')->constrained()->nullOnDelete();
            $table->string('discount_code')->nullable()->after('essentials_discount_id');
        });
    }

    public function down(): void
    {
        Schema::table('essentials_orders', function (Blueprint $table) {
            $table->dropConstrainedForeignId('essentials_discount_id');
            $table->dropColumn('discount_code');
        });
        Schema::dropIfExists('essentials_discount_redemptions');
        Schema::dropIfExists('essentials_discounts');
    }
};
