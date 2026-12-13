<?php

use Database\Seeders\FormDefinitionSeeder;
use Illuminate\Database\Migrations\Migration;

/**
 * Add the vendor application form to environments that already ran the earlier
 * seeds.
 *
 * The earlier seed migrations have already run everywhere and will not run
 * again, so a form added to the seeder now would never reach production
 * without this.
 *
 * Deliberately calls seedVendorApplication() ALONE rather than run().
 *
 * The partner migration could safely call run(), because at that point the
 * seeder's effect on the older forms was still what those forms looked like.
 * That is no longer true: fields() rewrites `position`, `is_required` and
 * `allows_other` from the shipped definition on every pass, so re-running the
 * whole seeder now would silently undo any reordering or required-flag change
 * an admin has made to the live questionnaire, volunteer, partner or feedback
 * forms. Wording is protected by the seeder; field order is not.
 *
 * Touching only the new form makes this migration inert for every form that
 * already exists — which is the property that lets it ship to production before
 * the vendor feature is switched on.
 */
return new class extends Migration
{
    public function up(): void
    {
        (new FormDefinitionSeeder)->seedVendorApplication();
    }

    public function down(): void
    {
        // Irreversible for the same reason as the earlier seeds: dropping a form
        // would take every submission attached to it.
    }
};
