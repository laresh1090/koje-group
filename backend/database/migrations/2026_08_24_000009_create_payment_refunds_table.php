<?php

use App\Models\Payment;
use App\Models\User;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * A refund against a payment.
 *
 * Recorded, not automated: no gateway refund API is called. Refunds are rare,
 * they want a human decision, and an automatic refund path is a much larger
 * surface than the problem justifies at this stage. An admin refunds by whatever
 * means they used to take the money, and records it here so the ledger matches.
 *
 * Partial refunds are real — a vendor who downgrades a stall — so the amount is
 * its own column rather than being implied by the payment.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('payment_refunds')) {
            return;
        }

        Schema::create('payment_refunds', function (Blueprint $table) {
            $table->id();
            $table->foreignIdFor(Payment::class)->constrained()->cascadeOnDelete();

            $table->decimal('amount', 12, 2);
            $table->char('currency', 3)->default('NGN');

            $table->text('reason')->nullable();

            // pending | completed | failed
            $table->string('status', 20)->default('pending');

            $table->foreignIdFor(User::class, 'recorded_by')->nullable()
                ->constrained('users')->nullOnDelete();

            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payment_refunds');
    }
};
