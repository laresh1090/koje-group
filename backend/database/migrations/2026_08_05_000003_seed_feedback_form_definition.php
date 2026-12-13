<?php

use Database\Seeders\FormDefinitionSeeder;
use Illuminate\Database\Migrations\Migration;

/**
 * Add the feedback form to environments that already ran the earlier seed.
 *
 * The 2026_08_04 migration has already run everywhere, so it will not run
 * again and the feedback rows it now produces would never appear. Same seeder,
 * run once more: it upserts by key and slug, leaving the questionnaire and
 * volunteer forms — and any wording the admin has since edited — untouched.
 */
return new class extends Migration
{
    public function up(): void
    {
        (new FormDefinitionSeeder)->run();
    }

    public function down(): void
    {
        // Irreversible for the same reason as the first seed: dropping a form
        // would take every submission attached to it.
    }
};
