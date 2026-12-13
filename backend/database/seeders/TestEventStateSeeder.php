<?php

namespace Database\Seeders;

use App\Models\Event;
use App\Models\EventFormSetting;
use App\Models\FormDefinition;
use App\Models\User;
use Illuminate\Database\Seeder;

/**
 * One published event per card state, for eyeballing the events grid.
 *
 * Every state is expressed through real columns — no flags exist purely for
 * testing, so what you see here is what a real event in that state renders.
 * All dates are relative to now, so the set stays valid whenever it is run.
 *
 * Not part of DatabaseSeeder: these are obviously-labelled fixtures and should
 * never land in a real database by default. Run it deliberately:
 *
 *   php artisan db:seed --class=TestEventStateSeeder
 *
 * Safe to re-run — it upserts by slug and re-bases the dates each time.
 */
class TestEventStateSeeder extends Seeder
{
    public function run(): void
    {
        $admin = User::updateOrCreate(
            ['email' => 'admin@koje.test'],
            [
                'name' => 'Koje Admin',
                'password' => 'password',
                'role' => User::ROLE_ADMIN,
            ]
        );

        // Feedback is a per-event form setting rather than a column on the
        // event, so the forms must exist before the switch can be flipped.
        $this->call(FormDefinitionSeeder::class);

        $feedbackForm = FormDefinition::where('key', FormDefinition::KEY_FEEDBACK)->first();

        foreach ($this->states() as $slug => $attributes) {
            $feedback = $attributes['feedback_enabled'];
            unset($attributes['feedback_enabled']);

            $event = Event::updateOrCreate(
                ['slug' => $slug],
                [
                    'venue' => 'Koje Gallery',
                    'address' => '2, Oluwakemi Street, Akowonjo, Lagos, Nigeria',
                    'banner_image' => '/images/event1.jpg',
                    'capacity' => 200,
                    'is_published' => true,
                    'created_by' => $admin->id,
                    ...$attributes,
                ]
            );

            if ($feedbackForm) {
                EventFormSetting::updateOrCreate(
                    ['event_id' => $event->id, 'form_definition_id' => $feedbackForm->id],
                    ['is_enabled' => $feedback],
                );
            }
        }
    }

    /**
     * The card states worth looking at, keyed by slug.
     *
     * @return array<string, array<string, mixed>>
     */
    protected function states(): array
    {
        return [
            // Started but not finished. Registration stays open (acceptsRegistrations
            // only closes once ends_at passes), and no feedback is offered yet.
            'test-happening-now' => [
                'title' => 'TEST Happening Now',
                'summary' => 'Started earlier today, still running — registration open, no feedback yet.',
                'description' => 'A test fixture for the "currently on" card state.',
                'starts_at' => now()->subHours(2),
                'ends_at' => now()->addHours(3),
                'feedback_enabled' => true,
            ],

            // Running across several days, to check the date badge and copy on a
            // multi-day event that is mid-run.
            'test-happening-now-multi-day' => [
                'title' => 'TEST Happening Now (Multi-Day)',
                'summary' => 'Began yesterday, ends tomorrow — a multi-day event mid-run.',
                'description' => 'A test fixture for a multi-day event that is currently on.',
                'starts_at' => now()->subDay()->setTime(10, 0),
                'ends_at' => now()->addDay()->setTime(18, 0),
                'feedback_enabled' => true,
            ],

            'test-upcoming-open' => [
                'title' => 'TEST Upcoming (Open)',
                'summary' => 'Still ahead and taking sign-ups.',
                'description' => 'A test fixture for the ordinary upcoming card state.',
                'starts_at' => now()->addDays(21)->setTime(18, 0),
                'ends_at' => now()->addDays(21)->setTime(21, 0),
                'feedback_enabled' => true,
            ],

            // The state from the bug report: sign-ups closed by hand while the
            // date is still ahead. Must show "Registration Closed" and NO
            // feedback button — there is nothing yet to give feedback on.
            'test-closed-upcoming' => [
                'title' => 'TEST Closed Upcoming',
                'summary' => 'Sign-ups closed, event still ahead.',
                'description' => 'A test fixture for an event closed early. Feedback must not appear here.',
                'starts_at' => now()->addDays(7)->setTime(18, 0),
                'ends_at' => now()->addDays(7)->setTime(21, 0),
                'registrations_closed' => true,
                'feedback_enabled' => true,
            ],

            // Closed by deadline rather than by hand — same card, different cause.
            'test-deadline-passed' => [
                'title' => 'TEST Deadline Passed',
                'summary' => 'Sign-up deadline has passed, event still ahead.',
                'description' => 'A test fixture for registration closing on its deadline.',
                'starts_at' => now()->addDays(10)->setTime(18, 0),
                'ends_at' => now()->addDays(10)->setTime(21, 0),
                'registration_closes_at' => now()->subDay(),
                'feedback_enabled' => true,
            ],

            // Over, with feedback on: "Event Ended" plus a live Submit Feedback.
            'test-ended-feedback-on' => [
                'title' => 'TEST Ended (Feedback On)',
                'summary' => 'Finished last week, feedback open.',
                'description' => 'A test fixture for a finished event collecting feedback.',
                'starts_at' => now()->subDays(7)->setTime(18, 0),
                'ends_at' => now()->subDays(7)->setTime(21, 0),
                'feedback_enabled' => true,
            ],

            // Over with feedback off: the closed statement stands alone.
            'test-ended-feedback-off' => [
                'title' => 'TEST Ended (Feedback Off)',
                'summary' => 'Finished last month, feedback switched off.',
                'description' => 'A test fixture for a finished event not collecting feedback.',
                'starts_at' => now()->subDays(30)->setTime(18, 0),
                'ends_at' => now()->subDays(30)->setTime(21, 0),
                'feedback_enabled' => false,
            ],

            // No ends_at at all: hasEnded() falls back to starts_at.
            'test-ended-no-end-time' => [
                'title' => 'TEST Ended (No End Time)',
                'summary' => 'Finished, with no end time recorded.',
                'description' => 'A test fixture for the ends_at fallback to starts_at.',
                'starts_at' => now()->subDays(3)->setTime(18, 0),
                'ends_at' => null,
                'feedback_enabled' => true,
            ],
        ];
    }
}
