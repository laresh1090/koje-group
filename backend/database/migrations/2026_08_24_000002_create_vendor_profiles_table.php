<?php

use App\Models\User;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * A business that trades with Koje. Permanent, and separate from any one edition.
 *
 * The unit that takes a stall, pays a fee and accumulates history is a BUSINESS,
 * not a person — so this table exists rather than hanging vendor data off users.
 * One person may run two brands; each is its own profile, its own application,
 * its own fee and its own history. This follows the reasoning already recorded
 * in volunteer_applications: being a vendor is not a user role, because the same
 * person can be a vendor, a donor and an attendee at once.
 *
 * Re-applying to a later edition reads from this row, which is what makes the
 * second application a matter of confirming details rather than retyping them.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('vendor_profiles')) {
            return;
        }

        Schema::create('vendor_profiles', function (Blueprint $table) {
            $table->id();

            // Nullable, nullOnDelete: an admin can create a profile for a vendor
            // who applied off-platform, and an applicant can exist before they
            // claim an account. Same shape as event_registrations and
            // event_donations, and the reason `email` below is the durable key.
            $table->foreignIdFor(User::class)->nullable()->constrained()->nullOnDelete();

            $table->string('business_name');

            // Generated from day one even though nothing public reads it yet.
            // Minting it later would mean either changing URLs after they have
            // been shared, or backfilling — both avoidable by doing it now.
            $table->string('slug')->unique();

            $table->string('contact_name');

            // The join key that survives the person, the account and the edition.
            // Lowercased on save so SupporterAccountLinker can match it.
            $table->string('email')->index();

            $table->string('phone')->nullable();
            $table->string('location')->nullable();

            // A string, not a foreign key: the category list is editorial and
            // drifts per edition, and a vendor whose category is retired must
            // not lose their history to a dangling reference.
            $table->string('category')->nullable();

            $table->text('description')->nullable();
            $table->unsignedSmallInteger('years_in_operation')->nullable();
            $table->unsignedSmallInteger('employee_count')->nullable();
            $table->string('registration_status', 30)->nullable();

            $table->string('website')->nullable();

            // Flat columns rather than a JSON blob: the admin filters on these
            // and the future public profile renders them individually, both of
            // which a JSON column makes awkward for no saving.
            $table->string('instagram')->nullable();
            $table->string('tiktok')->nullable();
            $table->string('facebook')->nullable();
            $table->string('x_handle')->nullable();

            $table->string('logo_path')->nullable();

            // Consent gate for the public vendor directory. Defaults to false and
            // is opted into explicitly — a public, indexed page carrying a small
            // business's photos and contact details must never be the default.
            $table->boolean('is_public')->default(false);

            // An explicit admin judgement, not a computed score. A stored rating
            // on a named small business is a reputation system that outlives the
            // context it was written in; a flag is honestly what it is.
            $table->boolean('is_preferred')->default(false);

            // Admin-only. Must never appear in a vendor-facing API resource.
            $table->text('internal_notes')->nullable();

            $table->timestamps();

            $table->index('category');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('vendor_profiles');
    }
};
