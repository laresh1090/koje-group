<?php

use App\Models\User;
use App\Models\VendorApplication;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Append-only audit of every status change on a vendor application.
 *
 * A flat status column answers "where is this now" but not "who rejected this
 * and why", which is the question that actually gets asked — by an admin
 * revisiting a decision, or by a vendor disputing one. Both matter more as
 * editions accumulate.
 *
 * Written inside the same transaction as the status change, by
 * VendorApplicationStateMachine and nothing else. That single-writer rule is
 * what makes this history complete rather than merely usually complete.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('vendor_application_events')) {
            return;
        }

        Schema::create('vendor_application_events', function (Blueprint $table) {
            $table->id();
            $table->foreignIdFor(VendorApplication::class)->constrained()->cascadeOnDelete();

            // Null on the row that records creation.
            $table->string('from_status', 20)->nullable();
            $table->string('to_status', 20);

            // Null when the system acted: the expiry sweep, or a payment webhook.
            $table->foreignIdFor(User::class, 'actor_id')->nullable()
                ->constrained('users')->nullOnDelete();

            // admin | vendor | system. Kept separately from actor_id so the
            // record still says who acted after that admin's account is deleted
            // and the foreign key nulls out.
            $table->string('actor_type', 20)->default('admin');

            // The rejection reason, the override justification, the withdrawal
            // reason. Admin-only unless explicitly shared with the vendor.
            $table->text('note')->nullable();

            // No updated_at: these rows are written once and never edited. An
            // editable audit trail is not an audit trail.
            $table->timestamp('created_at')->useCurrent();

            $table->index(['vendor_application_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('vendor_application_events');
    }
};
