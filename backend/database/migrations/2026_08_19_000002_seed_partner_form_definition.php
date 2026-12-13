<?php

use Database\Seeders\FormDefinitionSeeder;
use Illuminate\Database\Migrations\Migration;

/**
 * Add the partner form to environments that already ran the earlier seeds.
 *
 * The partner form shipped in the seeder but got no migration of its own, so
 * /partner reached a form that does not exist in production and rendered
 * "This form is not set up yet". The earlier seed migrations have already run
 * everywhere and will not run again, so the rows they now produce would never
 * appear.
 *
 * Same seeder, run once more. It matches on key and slug, so the
 * questionnaire, volunteer and feedback forms — and any wording an admin has
 * since edited — are left exactly as they are.
 */
return new class extends Migration
{
    public function up(): void
    {
        (new FormDefinitionSeeder)->run();
    }

    public function down(): void
    {
        // Irreversible for the same reason as the earlier seeds: dropping a
        // form would take every submission attached to it.
    }
};
