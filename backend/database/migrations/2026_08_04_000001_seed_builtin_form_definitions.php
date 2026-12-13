<?php

use Database\Seeders\FormDefinitionSeeder;
use Illuminate\Database\Migrations\Migration;

/**
 * Put the two built-in forms into every environment.
 *
 * The questionnaire and volunteer forms are structure the app cannot run
 * without — the wizard 404s and shows "This form could not be loaded." when
 * their rows are missing. Deploy only ever runs `migrate --force`, never
 * `db:seed`, so on production those rows never existed.
 *
 * Seeding from a migration is the exception rather than the pattern: this is
 * required data, not sample data. The seeder upserts by key and slug, so this
 * is safe on a database where the forms are already present and already edited.
 */
return new class extends Migration
{
    public function up(): void
    {
        (new FormDefinitionSeeder)->run();
    }

    public function down(): void
    {
        // Deliberately irreversible. Dropping the forms would take every
        // submission attached to them, and rolling this back is never the
        // intended way to remove a form.
    }
};
