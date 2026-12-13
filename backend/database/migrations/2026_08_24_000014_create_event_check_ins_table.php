<?php

use App\Models\Event;
use App\Models\User;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Who actually turned up.
 *
 * Polymorphic because the three parties — vendors, guests, volunteers — arrive
 * through the same door and the person on the desk does not care which table
 * they came from. Three separate check-in tables would mean three scanners.
 *
 * The unique constraint is the whole safety story: a second scan of the same
 * badge finds the existing row and does nothing, rather than inflating the
 * attendance figure. Same claim-first shape as event_email_logs.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('event_check_ins')) {
            return;
        }

        Schema::create('event_check_ins', function (Blueprint $table) {
            $table->id();

            $table->foreignIdFor(Event::class)->constrained()->cascadeOnDelete();

            // Vendor application, event registration, or volunteer submission.
            $table->morphs('checkable');

            $table->timestamp('checked_in_at')->useCurrent();

            // Who scanned them in. Null when the record predates an admin, or
            // that admin's account is later deleted — the check-in itself is
            // still true.
            $table->foreignIdFor(User::class, 'checked_in_by')->nullable()
                ->constrained('users')->nullOnDelete();

            // qr | manual | search. Worth knowing: if almost everything is
            // "manual", the QR flow is not working on the day.
            $table->string('method', 20)->default('qr');

            $table->timestamps();

            // One check-in per party per event. A double scan is a no-op, not a
            // duplicate. Named explicitly — the generated name would exceed
            // MySQL's 64-character identifier limit.
            $table->unique(
                ['event_id', 'checkable_type', 'checkable_id'],
                'event_check_ins_unique'
            );
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('event_check_ins');
    }
};
