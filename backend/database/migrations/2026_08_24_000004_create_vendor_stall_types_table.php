<?php

use App\Models\Event;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * The price list for one edition: what kinds of stall exist, what each costs,
 * and how many of each there are.
 *
 * Participation fees VARY — by stall size, by placement, by whether power is
 * included — so the fee cannot be a column on events. Tiers live here, priced
 * per edition, and the next edition gets its own rows rather than overwriting
 * the prices someone was already quoted.
 *
 * `capacity` is also where category caps come from: six food stalls and thirty
 * tables is expressed by capping the tiers, with no separate mechanism.
 *
 * IMPORTANT: the amount here is the CURRENT price, not the price anyone paid.
 * On acceptance it is snapshotted onto vendor_applications.fee_amount, so
 * editing a tier never re-prices a vendor who was already quoted.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('vendor_stall_types')) {
            return;
        }

        Schema::create('vendor_stall_types', function (Blueprint $table) {
            $table->id();
            $table->foreignIdFor(Event::class)->constrained()->cascadeOnDelete();

            $table->string('name');
            $table->text('description')->nullable();

            $table->decimal('amount', 12, 2);

            // Present from the first migration even though NGN is the only live
            // currency. The donations table already proved that an amount
            // without a currency becomes unusable the day a second one appears,
            // and by then every existing row is ambiguous.
            $table->char('currency', 3)->default('NGN');

            // Null means unlimited. Counted against applications that hold a
            // slot — see VendorApplication::STATUSES_HOLDING_A_SLOT. Expired and
            // rejected applications release their slot by virtue of not being in
            // that set, which is what makes the payment deadline meaningful.
            $table->unsignedSmallInteger('capacity')->nullable();

            $table->unsignedSmallInteger('position')->default(0);

            // Retire a tier without deleting it: applications already quoted
            // against it keep a valid reference, and history stays readable.
            $table->boolean('is_active')->default(true);

            $table->timestamps();

            $table->index(['event_id', 'is_active', 'position']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('vendor_stall_types');
    }
};
