<?php

use App\Models\EventVendorResource;
use App\Models\VendorApplication;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Which vendor took which file, and when.
 *
 * The one checklist item that cannot be derived from application state — every
 * other item is computed, and this table exists solely because "did they
 * actually collect the marketing kit" is not knowable any other way.
 *
 * It doubles as genuinely useful data: which assets vendors use, and which ones
 * nobody has ever opened.
 *
 * Deliberately NOT unique per (application, resource): a vendor downloading the
 * flyer three times is three real events, and collapsing them would lose the
 * fact that they came back for it.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('vendor_resource_downloads')) {
            return;
        }

        Schema::create('vendor_resource_downloads', function (Blueprint $table) {
            $table->id();

            $table->foreignIdFor(VendorApplication::class)->constrained()->cascadeOnDelete();

            // nullOnDelete, unlike the resource row itself: this is a record of
            // something that happened, and removing the file from the kit must
            // not erase the fact that someone took it.
            $table->foreignIdFor(EventVendorResource::class)->nullable()
                ->constrained()->nullOnDelete();

            $table->timestamp('downloaded_at')->useCurrent();

            // Named explicitly: the auto-generated name would be
            // vendor_resource_downloads_vendor_application_id_downloaded_at_index,
            // which is 66 characters and past MySQL's 64-character limit.
            $table->index(['vendor_application_id', 'downloaded_at'], 'vrd_application_downloaded_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('vendor_resource_downloads');
    }
};
