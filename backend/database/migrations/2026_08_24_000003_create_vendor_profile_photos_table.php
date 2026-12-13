<?php

use App\Models\VendorProfile;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Business and product photos for one vendor profile.
 *
 * A table rather than a JSON column on vendor_profiles: photos are ordered,
 * captioned, and replaced one at a time. A JSON array makes "delete the third
 * photo" a read-modify-write of the whole set, which is the shape that loses
 * data when two edits race.
 *
 * cascadeOnDelete because a photo has no meaning without its profile — unlike
 * applications and submissions, which are records of something that happened.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('vendor_profile_photos')) {
            return;
        }

        Schema::create('vendor_profile_photos', function (Blueprint $table) {
            $table->id();
            $table->foreignIdFor(VendorProfile::class)->constrained()->cascadeOnDelete();

            $table->string('path');
            $table->string('caption')->nullable();

            // product | business | stall. A string rather than an enum, so a new
            // kind ships as a code change without a migration — the same choice
            // form_fields.type makes.
            $table->string('kind', 20)->default('product');

            $table->unsignedSmallInteger('position')->default(0);

            $table->timestamps();

            $table->index(['vendor_profile_id', 'position']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('vendor_profile_photos');
    }
};
