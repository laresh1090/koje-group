<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * The measuring guide: which measurements the order form asks for (editable by
 * admin), and the guide video.
 *
 * The starting set of measurements is seeded HERE rather than in a seeder:
 * the order form cannot work without them, so every environment — production
 * included — must have them from the moment the table exists. Admin edits them
 * from then on.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('originals_measurement_fields', function (Blueprint $table) {
            $table->id();
            // Stable key the order stores values under, so renaming a label
            // never breaks reading an old order.
            $table->string('key', 60)->unique();
            $table->string('label');
            $table->string('group', 40);     // Upper body | Lower body | Lengths
            $table->text('how_to')->nullable();
            // Which outfit genders need it: ["men","women","unisex"].
            $table->json('applies_to');
            $table->unsignedSmallInteger('position')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        // One row. The guide video is either a YouTube video or an uploaded file.
        Schema::create('originals_settings', function (Blueprint $table) {
            $table->id();
            $table->string('guide_video_type', 10)->nullable();   // youtube | file | null
            $table->string('guide_video_youtube_id', 32)->nullable();
            $table->string('guide_video_path')->nullable();
            $table->timestamps();
        });

        $all = ['men', 'women', 'unisex'];
        $men = ['men', 'unisex'];
        $rows = [
            ['neck', 'Neck', 'Upper body', 'Measure around the base of the neck, where a shirt collar sits. Keep one finger under the tape.', $all],
            ['shoulder', 'Shoulder width', 'Upper body', 'From the tip of one shoulder bone straight across the back to the other.', $all],
            ['chest', 'Chest / Bust', 'Upper body', 'Around the fullest part of the chest or bust, under the arms, keeping the tape level.', $all],
            ['underbust', 'Under bust', 'Upper body', 'Around the ribcage, directly under the bust.', ['women']],
            ['waist', 'Waist', 'Upper body', 'Around your natural waist, the narrowest part of the torso, usually just above the belly button.', $all],
            ['bicep', 'Arm (bicep)', 'Upper body', 'Around the fullest part of the upper arm, with the arm relaxed.', $all],
            ['hip', 'Hips', 'Lower body', 'Around the fullest part of the hips and seat, feet together.', $all],
            ['thigh', 'Thigh', 'Lower body', 'Around the fullest part of one thigh, just below the crotch.', $men],
            ['sleeve', 'Sleeve length', 'Lengths', 'From the shoulder tip, down the outside of a slightly bent arm, to the wrist bone.', $all],
            ['top_length', 'Top length', 'Lengths', 'From the highest point of the shoulder, by the neck, down to where you want the top to end.', $all],
            ['dress_length', 'Dress / Skirt length', 'Lengths', 'From the waist (skirt) or shoulder (dress) down to where you want the hem. Wear the shoes you plan to wear.', ['women']],
            ['inseam', 'Inseam', 'Lengths', 'From the crotch down the inside of the leg to the ankle bone.', $men],
            ['trouser_length', 'Trouser length', 'Lengths', 'From the waist down the outside of the leg to where you want the hem.', $men],
        ];

        $now = now();
        DB::table('originals_measurement_fields')->insert(array_map(
            fn (array $r, int $i) => [
                'key' => $r[0],
                'label' => $r[1],
                'group' => $r[2],
                'how_to' => $r[3],
                'applies_to' => json_encode($r[4]),
                'position' => $i,
                'is_active' => true,
                'created_at' => $now,
                'updated_at' => $now,
            ],
            $rows,
            array_keys($rows),
        ));

        DB::table('originals_settings')->insert(['created_at' => $now, 'updated_at' => $now]);
    }

    public function down(): void
    {
        Schema::dropIfExists('originals_settings');
        Schema::dropIfExists('originals_measurement_fields');
    }
};
