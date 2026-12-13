<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * The bank account donors can transfer to from /donate. Admins can edit or
 * turn it off later under Donation Accounts.
 */
return new class extends Migration
{
    public function up(): void
    {
        // Tests set up their own accounts.
        if (app()->runningUnitTests()) {
            return;
        }

        $exists = DB::table('donation_accounts')
            ->whereNull('event_id')
            ->where('account_number', '0104020404')
            ->exists();

        if (! $exists) {
            DB::table('donation_accounts')->insert([
                'event_id' => null,
                'currency' => 'NGN',
                'bank_name' => 'Sterling Bank',
                'account_name' => 'KOJE ORIGINALS',
                'account_number' => '0104020404',
                'is_active' => true,
                'sort_order' => 0,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }

    public function down(): void
    {
        DB::table('donation_accounts')
            ->whereNull('event_id')
            ->where('account_number', '0104020404')
            ->delete();
    }
};
