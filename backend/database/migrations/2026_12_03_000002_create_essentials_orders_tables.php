<?php

use App\Models\User;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Koje Essentials orders (docs/plans/essentials/00-MASTER-PLAN.md §2).
 *
 * Every price, name, size and fee is COPIED onto the order and its items when
 * it is placed, so an order still reads right after a product, zone or pickup
 * point is edited or deleted. The links back (product_id, variant_id, zone and
 * pickup ids) are kept where they still exist, but nothing depends on them.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('essentials_orders', function (Blueprint $table) {
            $table->id();
            $table->string('reference', 12)->unique();          // KE-XXXXXX
            $table->foreignIdFor(User::class)->nullable()->constrained()->nullOnDelete();

            $table->string('name');
            $table->string('email')->index();
            $table->string('phone', 40);

            $table->string('method', 10);                       // delivery | pickup
            $table->foreignId('essentials_delivery_zone_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('essentials_pickup_point_id')->nullable()->constrained()->nullOnDelete();
            // Snapshot of the chosen zone / pickup point.
            $table->string('place_name');
            $table->string('place_detail', 500)->nullable();    // ETA, or pickup address + hours

            // Delivery address (delivery only).
            $table->string('address', 500)->nullable();
            $table->string('city', 120)->nullable();
            $table->string('state', 60)->nullable();
            $table->string('landmark', 255)->nullable();
            $table->string('notes', 1000)->nullable();

            $table->decimal('subtotal', 12, 2);
            $table->decimal('delivery_fee', 12, 2)->default(0);
            $table->decimal('discount', 12, 2)->default(0);      // discount codes come later
            $table->decimal('total', 12, 2);
            $table->char('currency', 3)->default('NGN');

            $table->string('status', 20)->default('pending_payment');
            // Paid, but something needs a person: e.g. two people paid for the last piece.
            $table->boolean('needs_attention')->default(false);
            $table->string('attention_note', 1000)->nullable();
            $table->text('admin_notes')->nullable();

            $table->timestamp('paid_at')->nullable();
            $table->timestamp('packed_at')->nullable();
            $table->timestamp('dispatched_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->timestamps();

            $table->index(['status', 'created_at']);
        });

        Schema::create('essentials_order_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('essentials_order_id')->constrained()->cascadeOnDelete();
            $table->foreignId('essentials_product_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('essentials_variant_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name');
            $table->string('slug');
            $table->string('size', 10);
            $table->string('color', 60)->nullable();
            $table->string('image')->nullable();
            $table->decimal('unit_price', 12, 2);
            $table->unsignedInteger('qty');
            $table->decimal('line_total', 12, 2);
            $table->timestamps();
        });

        // History: who moved an order to which status, and when.
        Schema::create('essentials_order_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('essentials_order_id')->constrained()->cascadeOnDelete();
            $table->string('from_status', 20)->nullable();
            $table->string('to_status', 20);
            $table->foreignIdFor(User::class)->nullable()->constrained()->nullOnDelete();
            $table->string('note', 1000)->nullable();
            $table->timestamp('created_at')->useCurrent();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('essentials_order_events');
        Schema::dropIfExists('essentials_order_items');
        Schema::dropIfExists('essentials_orders');
    }
};
