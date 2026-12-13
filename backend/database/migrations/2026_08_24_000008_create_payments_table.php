<?php

use App\Models\User;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Gateway-verified money.
 *
 * Deliberately NOT event_donations. That table holds self-reported pledges — its
 * own migration says never to present a sum of them as revenue — and a
 * participation fee is the opposite: it is only true once a gateway confirmed
 * it. Conflating the two would make one of them a lie.
 *
 * Polymorphic so ticketing or anything else that takes money later reuses this
 * rather than growing a third money table.
 *
 * Gateway-agnostic columns (`provider`, `provider_reference`, `raw_payload`) so
 * the schema survives a switch of provider. The integration code is written once
 * for one provider; this is not a multi-provider abstraction.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('payments')) {
            return;
        }

        Schema::create('payments', function (Blueprint $table) {
            $table->id();

            $table->morphs('payable');

            $table->foreignIdFor(User::class)->nullable()->constrained()->nullOnDelete();

            // The durable key, exactly as on every other supporter table: the
            // payment still identifies a person after an account is deleted.
            $table->string('email')->index();

            $table->string('provider', 20)->default('placeholder');

            // The gateway's own reference. UNIQUE is what makes webhook replay
            // safe: a redelivered webhook finds the existing row instead of
            // creating a second payment.
            $table->string('provider_reference')->nullable()->unique();

            // Ours, generated before the gateway is called, so a payment is
            // traceable even when the network call fails outright.
            $table->string('our_reference')->unique();

            // IN MAJOR UNITS (naira). Paystack transacts in kobo — convert at
            // the boundary and keep the kobo figure in raw_payload. Mixing units
            // in one column is the classic way this goes wrong.
            $table->decimal('amount', 12, 2);
            $table->char('currency', 3)->default('NGN');

            // pending | success | failed | abandoned | refunded
            $table->string('status', 20)->default('pending');

            $table->string('channel', 30)->nullable();

            // What the gateway says, versus when WE checked. A `success` without
            // verified_at has not been confirmed server-side and must never be
            // trusted — see VendorPaymentService.
            $table->dateTime('paid_at')->nullable();
            $table->dateTime('verified_at')->nullable();

            // The bank-transfer escape hatch. Every Nigerian payment flow needs
            // one; without it an admin marks people paid in a spreadsheet and
            // this ledger stops matching reality within one edition.
            $table->boolean('is_manual')->default(false);
            $table->foreignIdFor(User::class, 'recorded_by')->nullable()
                ->constrained('users')->nullOnDelete();

            // The verification response, verbatim, for reconciliation and
            // disputes. Never parsed for business logic.
            $table->json('raw_payload')->nullable();

            $table->timestamps();

            $table->index(['status', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payments');
    }
};
