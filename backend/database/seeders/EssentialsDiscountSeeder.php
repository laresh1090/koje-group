<?php

namespace Database\Seeders;

use App\Models\EssentialsDiscount;
use Illuminate\Database\Seeder;

/** WELCOME10: the code the Essentials sign-up popup gives out. Safe to re-run. */
class EssentialsDiscountSeeder extends Seeder
{
    public function run(): void
    {
        EssentialsDiscount::firstOrCreate(['code' => 'WELCOME10'], [
            'description' => 'Sign-up popup: 10% off a first order.',
            'type' => 'percent',
            'value' => 10,
            'first_order_only' => true,
            'max_uses_per_email' => 1,
            'applies_to' => 'all',
            'is_active' => true,
        ]);
    }
}
