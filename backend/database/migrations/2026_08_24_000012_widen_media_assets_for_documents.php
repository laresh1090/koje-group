<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Let the media library hold more than images.
 *
 * A vendor marketing kit is flyers (PDF), promo videos (MP4) and logos — the
 * library was built for the campaign editor, which only ever needed images, so
 * both the upload rule and the `size` column assumed small pictures.
 *
 * Two changes, both additive:
 *
 * 1. `size` becomes a big integer. unsignedInteger caps at ~4.29 GB, which is
 *    fine, but a 32-bit column storing byte counts for video files is a limit
 *    worth removing while nothing depends on it.
 *
 * 2. `kind` records what the file IS, so the picker can filter — an admin
 *    attaching a promo video should not scroll past every logo ever uploaded.
 *    Existing rows are backfilled to 'image', which is what they all are.
 *
 * Nothing existing reads `kind`, and the campaign editor keeps working
 * unchanged: it simply ignores a column it does not know about.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('media_assets', function (Blueprint $table) {
            if (! Schema::hasColumn('media_assets', 'kind')) {
                // image | video | document | audio | other.
                $table->string('kind', 20)->default('image')->after('mime');
            }
        });

        // Every row that predates this column is an image, by definition — the
        // library accepted nothing else until now.
        if (Schema::hasColumn('media_assets', 'kind')) {
            DB::table('media_assets')
                ->whereNull('kind')
                ->update(['kind' => 'image']);
        }

        Schema::table('media_assets', function (Blueprint $table) {
            $table->unsignedBigInteger('size')->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('media_assets', function (Blueprint $table) {
            if (Schema::hasColumn('media_assets', 'kind')) {
                $table->dropColumn('kind');
            }
        });

        // `size` is deliberately left widened: narrowing it could truncate a
        // real value, and a column that is bigger than it needs to be costs
        // nothing.
    }
};
