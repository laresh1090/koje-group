<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Order desk (phase 3): which emails went out, when a refund was recorded,
 * how much stock each line really took, and the store settings table.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('essentials_orders', function (Blueprint $table) {
            // {"confirmed": "2026-12-03T10:00:00+01:00", ...}: each email once.
            $table->json('emails_sent')->nullable()->after('admin_notes');
            $table->timestamp('refunded_at')->nullable()->after('cancelled_at');
        });

        Schema::table('essentials_order_items', function (Blueprint $table) {
            // What was really taken off stock at payment (less than qty on a
            // shortfall). Put back on cancel/refund, then zeroed.
            $table->unsignedInteger('qty_taken')->default(0)->after('qty');
        });

        // Orders paid before this column existed took their full quantity,
        // unless they were flagged for a shortfall.
        DB::table('essentials_order_items')
            ->whereIn('essentials_order_id', DB::table('essentials_orders')
                ->whereNotNull('paid_at')->where('needs_attention', false)->select('id'))
            ->update(['qty_taken' => DB::raw('qty')]);

        Schema::create('essentials_settings', function (Blueprint $table) {
            $table->string('key')->primary();
            $table->text('value')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('essentials_settings');
        Schema::table('essentials_order_items', fn (Blueprint $t) => $t->dropColumn('qty_taken'));
        Schema::table('essentials_orders', fn (Blueprint $t) => $t->dropColumn(['emails_sent', 'refunded_at']));
    }
};
