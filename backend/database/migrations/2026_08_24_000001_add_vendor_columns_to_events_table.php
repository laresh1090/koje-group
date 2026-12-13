<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Vendor-facing settings for one edition.
 *
 * `vendor_applications_enabled` mirrors the existing donations_enabled /
 * volunteers_enabled shape rather than using event_form_settings, because these
 * flags travel with a whole subsystem (a window, a capacity, a payment term),
 * not merely with whether one form is collected. It also lets the entire vendor
 * platform ship switched OFF, which is how it lands mid-edition without
 * disturbing anything live.
 *
 * The application window is deliberately separate from registration_closes_at:
 * vendor applications close weeks before guest registration does.
 *
 * PRODUCTION SAFETY
 * -----------------
 * This is the only vendor migration that touches an existing table, so it is
 * the only one that can affect anything already running. It is additive only:
 * every column is nullable or carries a default, nothing existing is renamed,
 * retyped or dropped, and no data is backfilled. Existing rows keep working
 * untouched, and existing SELECTs are unaffected because nothing here changes a
 * column they read.
 *
 * The defaults are chosen so that a deployed-but-unswitched-on feature is inert:
 * vendor_applications_enabled defaults to false, so every event that already
 * exists — and every event created before an admin opts in — behaves exactly as
 * it does today.
 *
 * Each column is guarded by hasColumn() so a partially-applied migration (an
 * interrupted deploy, a hand-patched database) can be re-run without erroring
 * on "column already exists".
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('events', function (Blueprint $table) {
            if (! Schema::hasColumn('events', 'vendor_applications_enabled')) {
                $table->boolean('vendor_applications_enabled')->default(false)->after('volunteers_enabled');
            }

            if (! Schema::hasColumn('events', 'vendor_applications_open_at')) {
                $table->dateTime('vendor_applications_open_at')->nullable();
            }

            if (! Schema::hasColumn('events', 'vendor_applications_close_at')) {
                $table->dateTime('vendor_applications_close_at')->nullable();
            }

            // Overall vendor cap. Distinct from `capacity`, which counts guests.
            // Per-tier caps live on vendor_stall_types — this is the ceiling
            // across all tiers.
            if (! Schema::hasColumn('events', 'vendor_capacity')) {
                $table->unsignedSmallInteger('vendor_capacity')->nullable();
            }

            // How long an accepted vendor has to pay before the slot is released
            // back to the waitlist. Drives payment_due_at at acceptance.
            if (! Schema::hasColumn('events', 'vendor_payment_window_days')) {
                $table->unsignedSmallInteger('vendor_payment_window_days')->default(7);
            }

            // Rich text shown on the vendor dashboard once payment clears:
            // venue, setup time, parking, loading, rules, emergency contact.
            // One prose field rather than fifteen columns — the content differs
            // per edition and per venue, and an admin writing prose is faster
            // than an admin filling fifteen boxes.
            if (! Schema::hasColumn('events', 'vendor_guide')) {
                $table->longText('vendor_guide')->nullable();
            }

            // Suggested captions and hashtags. Copy-to-clipboard content, not a
            // downloadable file, so it lives here rather than in media_assets.
            if (! Schema::hasColumn('events', 'vendor_marketing_copy')) {
                $table->longText('vendor_marketing_copy')->nullable();
            }

            // The agreement a vendor accepts, and which version they accepted.
            // Storing the version is what makes the acceptance meaningful later:
            // "they agreed to v2 on this date" survives the text being edited.
            if (! Schema::hasColumn('events', 'agreement_version')) {
                $table->string('agreement_version', 20)->nullable();
            }

            if (! Schema::hasColumn('events', 'agreement_body')) {
                $table->longText('agreement_body')->nullable();
            }
        });
    }

    public function down(): void
    {
        // Guarded individually so a partial up() can still be rolled back.
        //
        // NOTE: rolling this back DOES destroy any vendor guide, marketing copy
        // and agreement text an admin has written. That is unavoidable when
        // dropping the columns that hold them, but it is worth knowing before
        // running this against anything but a development database.
        Schema::table('events', function (Blueprint $table) {
            foreach ([
                'vendor_applications_enabled',
                'vendor_applications_open_at',
                'vendor_applications_close_at',
                'vendor_capacity',
                'vendor_payment_window_days',
                'vendor_guide',
                'vendor_marketing_copy',
                'agreement_version',
                'agreement_body',
            ] as $column) {
                if (Schema::hasColumn('events', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
