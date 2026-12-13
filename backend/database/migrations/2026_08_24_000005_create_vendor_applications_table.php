<?php

use App\Models\Event;
use App\Models\FormSubmission;
use App\Models\VendorProfile;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * One business applying to one edition.
 *
 * The permanent identity lives on vendor_profiles; this row is everything that
 * is true only of this edition — what they asked for, what they were given,
 * what they were charged, and where they got to in the process.
 *
 * Status is never written directly. VendorApplicationStateMachine owns every
 * transition, applies the side effects and records an audit row, which is what
 * makes vendor_application_events a trustworthy history rather than a partial one.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('vendor_applications')) {
            return;
        }

        Schema::create('vendor_applications', function (Blueprint $table) {
            $table->id();

            $table->foreignIdFor(Event::class)->constrained()->cascadeOnDelete();
            $table->foreignIdFor(VendorProfile::class)->constrained()->cascadeOnDelete();

            // The per-edition questions (what are you selling, power needs, and
            // so on) live in the form builder, so KOJE can change what is asked
            // next edition without a deploy. Nullable because an admin can enter
            // an application that never went through the public form.
            $table->foreignIdFor(FormSubmission::class)->nullable()->constrained()->nullOnDelete();

            // draft | submitted | under_review | accepted | waitlisted | rejected
            // | awaiting_payment | paid | confirmed | expired | withdrawn | cancelled
            // A string, not an enum: adding a state should be a code change.
            $table->string('status', 20)->default('draft');

            // What the vendor asked for versus what admin actually granted. Two
            // columns because vendors ask for the premium corner and admin has
            // the last word — collapsing them would lose the request the moment
            // a decision is made.
            $table->foreignId('requested_stall_type_id')->nullable()
                ->constrained('vendor_stall_types')->nullOnDelete();
            $table->foreignId('assigned_stall_type_id')->nullable()
                ->constrained('vendor_stall_types')->nullOnDelete();

            // SNAPSHOT, written at acceptance from the assigned tier. Not a
            // lookup: editing a tier's price afterwards, or cloning the event
            // for the next edition, must never silently re-price someone who was
            // already quoted. The row records what was true, not what config
            // says today.
            $table->decimal('fee_amount', 12, 2)->nullable();
            $table->char('fee_currency', 3)->nullable();

            // A negotiated rate, a returning-vendor discount, a sponsor's guest.
            // Without this admin settles it off-platform and the ledger lies.
            // fee_note is required by the request whenever an override is set,
            // so a discount always carries its reason.
            $table->decimal('fee_override_amount', 12, 2)->nullable();
            $table->string('fee_note')->nullable();

            // Set at acceptance from events.vendor_payment_window_days. An
            // accepted vendor who never pays would otherwise hold a stall
            // forever; the expiry sweep reads this and releases the slot.
            $table->dateTime('payment_due_at')->nullable();

            // Assigned late and printed on the confirmation. This is deliberately
            // a plain string instead of a venue-map feature — a stall number on
            // the dashboard and in the email covers nearly all of the value.
            $table->string('stall_number', 20)->nullable();

            // WHICH version was accepted, not merely that something was. If the
            // agreement is edited afterwards, this is the difference between a
            // record and a guess.
            $table->string('agreement_version', 20)->nullable();
            $table->dateTime('agreement_accepted_at')->nullable();

            // Denormalised at submit: has this profile ever reached `confirmed`?
            // Computed once here because the admin list sorts and filters on it,
            // and deriving it per row is a query per application.
            $table->boolean('is_returning')->default(false);

            // Admin-only. Must never appear in a vendor-facing API resource.
            $table->text('admin_notes')->nullable();

            $table->dateTime('submitted_at')->nullable();
            $table->dateTime('decided_at')->nullable();

            $table->timestamps();

            // One application per business per edition. Keyed on the profile, NOT
            // on user and NOT on email: one person may run two brands, and each
            // brand takes its own stall, pays its own fee and keeps its own
            // history. Neither column is nullable, so unlike the volunteer
            // constraint this needs no NULL-distinctness caveat.
            $table->unique(['event_id', 'vendor_profile_id']);

            $table->index(['event_id', 'status']);
            $table->index(['vendor_profile_id', 'created_at']);

            // The expiry sweep reads exactly this pair.
            $table->index(['status', 'payment_due_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('vendor_applications');
    }
};
