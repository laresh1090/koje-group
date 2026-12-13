<?php

namespace Database\Seeders;

use App\Models\Event;
use App\Models\User;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $admin = User::updateOrCreate(
            ['email' => 'admin@koje.test'],
            [
                'name' => 'Koje Admin',
                'password' => 'password',
                'role' => User::ROLE_ADMIN,
            ]
        );

        User::updateOrCreate(
            ['email' => 'user@koje.test'],
            [
                'name' => 'Sample User',
                'password' => 'password',
                'role' => User::ROLE_USER,
            ]
        );

        Event::updateOrCreate(
            ['slug' => 'koje-originals-fashion-show'],
            [
                'title' => 'Koje Originals Fashion Show',
                'summary' => 'An evening of elegance and culture celebrating Afrocentric fashion.',
                'description' => 'Join us for an unforgettable evening showcasing bespoke Afrocentric fashion from Koje Originals. Meet the designers, network with creatives, and experience the craftsmanship first-hand.',
                'starts_at' => now()->addDays(14)->setTime(18, 0),
                'ends_at' => now()->addDays(14)->setTime(21, 0),
                'venue' => 'Koje Gallery',
                'address' => '2, Oluwakemi Street, Akowonjo, Lagos, Nigeria',
                'banner_image' => '/images/event1.jpg',
                'capacity' => 200,
                'is_published' => true,
                'created_by' => $admin->id,
            ]
        );

        // The questionnaire and volunteer forms. Safe to re-run: it upserts by
        // key and slug, so it never duplicates questions or overwrites wording
        // the admin has edited.
        $this->call(FormDefinitionSeeder::class);

        // The starting Koje Originals catalogue. Only fills an empty catalogue.
        $this->call(OriginalsCatalogueSeeder::class);

        // The starting Koje Essentials catalogue. Only fills an empty catalogue.
        $this->call(EssentialsCatalogueSeeder::class);
        $this->call(EssentialsDiscountSeeder::class);
    }
}
