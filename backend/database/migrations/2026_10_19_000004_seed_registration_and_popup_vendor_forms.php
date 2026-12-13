<?php

use Database\Seeders\FormDefinitionSeeder;
use Illuminate\Database\Migrations\Migration;

/**
 * Add the event registration form and the pop-up vendor form.
 *
 * Seeds ONLY these two, for the reason given in 2026_08_24_000007: re-running
 * the whole seeder would reset field order on forms an admin may have edited.
 */
return new class extends Migration
{
    public function up(): void
    {
        $seeder = new FormDefinitionSeeder;
        $seeder->seedEventRegistration();
        $seeder->seedPopupVendor();
    }

    public function down(): void
    {
        // Irreversible: dropping a form would take its submissions with it.
    }
};
