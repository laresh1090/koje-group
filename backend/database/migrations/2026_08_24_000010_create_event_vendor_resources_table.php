<?php

use App\Models\Event;
use App\Models\MediaAsset;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * The marketing kit for one edition: which files a confirmed vendor may take.
 *
 * A join table rather than columns on media_assets, because the same logo is a
 * resource for five editions and must not be duplicated per event. It also
 * carries the per-edition framing — the title and description a vendor reads —
 * which belongs to the pairing, not to the file.
 *
 * Access is decided in the policy, never here: resources unlock only once the
 * participation fee is paid, and a row in this table is an offer, not a grant.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('event_vendor_resources')) {
            return;
        }

        Schema::create('event_vendor_resources', function (Blueprint $table) {
            $table->id();

            $table->foreignIdFor(Event::class)->constrained()->cascadeOnDelete();

            // cascadeOnDelete: an offer of a file that no longer exists is not
            // worth keeping, unlike a download record, which is history.
            $table->foreignIdFor(MediaAsset::class)->constrained()->cascadeOnDelete();

            // flyer | story_template | whatsapp | video | logo | caption_pack |
            // guide | other. A string, not an enum, so a new kind of asset ships
            // as a code change rather than a migration.
            $table->string('kind', 30)->default('other');

            // What the vendor sees. Held here rather than on the asset because
            // the same file is "Christmas Edition flyer" in one market and
            // "Summer Edition flyer" in the next.
            $table->string('title');
            $table->text('description')->nullable();

            $table->unsignedSmallInteger('position')->default(0);

            $table->timestamps();

            $table->index(['event_id', 'position']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('event_vendor_resources');
    }
};
