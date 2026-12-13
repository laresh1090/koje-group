<?php

use App\Models\Event;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Which edition a campaign's audience is scoped to.
 *
 * The vendor audiences need it: "unpaid vendors" across every edition anyone
 * ever ran is not a list a human means to send to — it is a mistake waiting to
 * be made. `Campaign::EVENT_SCOPED_AUDIENCES` names the ones that require this,
 * and the controller rejects them without it.
 *
 * Nullable, so every existing campaign and every non-vendor audience is
 * unaffected. nullOnDelete rather than cascade: deleting an event must not take
 * the record of a campaign that was already sent.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('campaigns', function (Blueprint $table) {
            if (! Schema::hasColumn('campaigns', 'event_id')) {
                $table->foreignIdFor(Event::class)->nullable()->after('audience')
                    ->constrained()->nullOnDelete();
            }
        });
    }

    public function down(): void
    {
        Schema::table('campaigns', function (Blueprint $table) {
            if (Schema::hasColumn('campaigns', 'event_id')) {
                $table->dropConstrainedForeignId('event_id');
            }
        });
    }
};
