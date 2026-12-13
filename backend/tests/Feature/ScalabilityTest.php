<?php

namespace Tests\Feature;

use App\Models\Campaign;
use App\Models\CampaignTrigger;
use App\Models\Event;
use App\Models\EventDonation;
use App\Models\EventEmailLog;
use App\Models\FormField;
use App\Models\FormSubmissionAnswer;
use App\Models\FormUpload;
use App\Models\NewsletterSubscriber;
use App\Models\User;
use App\Models\VendorApplication;
use App\Models\VendorProfile;
use App\Models\VendorStallType;
use App\Services\ScheduleResolver;
use App\Services\SupporterAudienceResolver;
use Database\Seeders\FormDefinitionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Schema;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Guards against work that grows with the data: a list or sweep that costs a
 * query per row is fine with ten rows and falls over with ten thousand.
 *
 * Most tests here run the same thing at two sizes and require the query count
 * to stay the same.
 */
class ScalabilityTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(FormDefinitionSeeder::class);
        Mail::fake();
    }

    /** Number of queries $callback runs. */
    private function countQueries(callable $callback): int
    {
        DB::flushQueryLog();
        DB::enableQueryLog();

        $callback();

        $count = count(DB::getQueryLog());
        DB::disableQueryLog();

        return $count;
    }

    private function admin(): User
    {
        return User::factory()->create(['role' => User::ROLE_ADMIN]);
    }

    private function event(array $attributes = []): Event
    {
        static $n = 0;
        $n++;

        return Event::create(array_merge([
            'title' => "Event {$n}",
            'starts_at' => now()->addDays(10),
            'is_published' => true,
            'capacity' => 500,
        ], $attributes));
    }

    private function registrants(Event $event, int $count, string $prefix = 'guest'): void
    {
        for ($i = 1; $i <= $count; $i++) {
            $event->registrations()->create([
                'name' => "Guest {$i}",
                'email' => "{$prefix}{$event->id}-{$i}@example.com",
            ]);
        }
    }

    /* ----------------------------------------------------------------
     | Admin lists: cost must not grow with the number of rows
     * ---------------------------------------------------------------- */

    public function test_admin_registration_list_costs_the_same_for_2_or_12_rows(): void
    {
        Sanctum::actingAs($this->admin());

        // Spread across events so each row carries its own event block
        // (capacity set, so is_full has to count).
        foreach (range(1, 2) as $_) {
            $this->registrants($this->event(), 1);
        }
        $small = $this->countQueries(fn () => $this->getJson('/api/admin/registrations')->assertOk());

        foreach (range(1, 10) as $_) {
            $this->registrants($this->event(), 1);
        }
        $large = $this->countQueries(fn () => $this->getJson('/api/admin/registrations')->assertOk());

        $this->assertSame($small, $large, "Registration list went from {$small} to {$large} queries.");
    }

    public function test_admin_event_list_costs_the_same_for_2_or_12_events(): void
    {
        Sanctum::actingAs($this->admin());

        foreach (range(1, 2) as $_) {
            $this->event();
        }
        $small = $this->countQueries(fn () => $this->getJson('/api/admin/events')->assertOk());

        foreach (range(1, 10) as $_) {
            $this->event();
        }
        $large = $this->countQueries(fn () => $this->getJson('/api/admin/events')->assertOk());

        $this->assertSame($small, $large, "Event list went from {$small} to {$large} queries.");
    }

    public function test_admin_vendor_application_list_costs_the_same_for_2_or_12_rows(): void
    {
        $admin = $this->admin();
        $event = $this->event(['event_type' => Event::TYPE_POPUP, 'vendor_applications_enabled' => true]);
        $tier = VendorStallType::create([
            'event_id' => $event->id, 'name' => 'Table', 'amount' => 50000, 'capacity' => 20,
        ]);

        $apply = function (int $count) use ($event, $tier) {
            static $n = 0;
            for ($i = 0; $i < $count; $i++) {
                $n++;
                $profile = VendorProfile::create([
                    'user_id' => User::factory()->create()->id,
                    'business_name' => "Business {$n}",
                    'contact_name' => "Owner {$n}",
                    'email' => "vendor{$n}@example.com",
                ]);
                VendorApplication::create([
                    'event_id' => $event->id,
                    'vendor_profile_id' => $profile->id,
                    'requested_stall_type_id' => $tier->id,
                ]);
            }
        };

        Sanctum::actingAs($admin);

        $apply(2);
        $small = $this->countQueries(fn () => $this->getJson('/api/admin/vendor-applications')->assertOk());

        $apply(10);
        $large = $this->countQueries(fn () => $this->getJson('/api/admin/vendor-applications')->assertOk());

        $this->assertSame($small, $large, "Vendor application list went from {$small} to {$large} queries.");
    }

    public function test_file_answers_load_their_uploads_in_one_query(): void
    {
        $field = FormField::query()->firstOrFail();

        $answers = collect(range(1, 6))->map(function ($i) use ($field) {
            FormUpload::create([
                'token' => "tok{$i}",
                'form_field_id' => $field->id,
                'path' => "form-uploads/{$i}.pdf",
                'original_name' => "file{$i}.pdf",
                'size' => 10,
            ]);

            return new FormSubmissionAnswer([
                'field_type' => FormField::TYPE_FILE,
                'value' => "tok{$i}",
            ]);
        });

        $queries = $this->countQueries(function () use ($answers) {
            FormSubmissionAnswer::preloadUploads($answers);
            $this->assertSame('file4.pdf', $answers[3]->display());
            $answers->each->display();
        });

        $this->assertSame(1, $queries);
    }

    /* ----------------------------------------------------------------
     | Hourly lifecycle sweep
     * ---------------------------------------------------------------- */

    public function test_lifecycle_sweep_sends_every_due_touch_once(): void
    {
        // Started three days ago: all four touches are due.
        $event = $this->event(['starts_at' => now()->subDays(3), 'capacity' => null]);
        $this->registrants($event, 3);

        $this->artisan('events:send-lifecycle')->assertSuccessful();
        $this->assertSame(12, EventEmailLog::count());

        $this->artisan('events:send-lifecycle')->assertSuccessful();
        $this->assertSame(12, EventEmailLog::count());
    }

    public function test_lifecycle_sweep_cost_does_not_grow_with_guests_once_sent(): void
    {
        $event = $this->event(['starts_at' => now()->subDays(3), 'capacity' => null]);
        $this->registrants($event, 3);
        $this->artisan('events:send-lifecycle');
        $small = $this->countQueries(fn () => $this->artisan('events:send-lifecycle'));

        $this->registrants($event, 30, 'more');
        $this->artisan('events:send-lifecycle');
        $large = $this->countQueries(fn () => $this->artisan('events:send-lifecycle'));

        // Previously ~5 queries per guest per hour; now a fixed handful.
        $this->assertSame($small, $large, "Hourly sweep went from {$small} to {$large} queries.");
    }

    public function test_an_event_with_nothing_due_does_not_load_its_guests(): void
    {
        $event = $this->event(['starts_at' => now()->addDays(50), 'capacity' => null]);
        $this->registrants($event, 2);
        $small = $this->countQueries(fn () => $this->artisan('events:send-lifecycle'));

        $this->registrants($event, 20, 'more');
        $large = $this->countQueries(fn () => $this->artisan('events:send-lifecycle'));

        $this->assertSame($small, $large);
        $this->assertSame(0, EventEmailLog::count());
    }

    public function test_schedule_resolver_reuses_defaults_it_is_given(): void
    {
        $resolver = app(ScheduleResolver::class);
        $defaults = $resolver->defaults();
        $event = $this->event()->load('scheduleOverrides');

        $queries = $this->countQueries(fn () => $resolver->forEvent($event, $defaults));

        $this->assertSame(0, $queries);
    }

    /* ----------------------------------------------------------------
     | Campaign triggers
     * ---------------------------------------------------------------- */

    private function triggeredCampaign(): Campaign
    {
        return Campaign::create([
            'subject' => 'Triggered',
            'body' => 'Body',
            'audience' => Campaign::AUDIENCE_UPLOADED,
            'status' => Campaign::STATUS_DRAFT,
            'created_by' => $this->admin()->id,
        ]);
    }

    public function test_an_event_trigger_that_already_fired_does_not_reload_guests(): void
    {
        Bus::fake();
        $event = $this->event(['starts_at' => now()->addDays(3), 'capacity' => null]);
        $this->registrants($event, 2);
        $this->triggeredCampaign()->triggers()->create([
            'type' => CampaignTrigger::TYPE_EVENT_REGISTRATION,
            'event_id' => $event->id,
            'offset_days' => 10,
            'offset_direction' => 'before',
            'time_of_day' => '09:00:00',
        ]);

        $this->artisan('campaigns:fire-triggers');
        $small = $this->countQueries(fn () => $this->artisan('campaigns:fire-triggers'));

        $this->registrants($event, 20, 'late');
        $large = $this->countQueries(fn () => $this->artisan('campaigns:fire-triggers'));

        $this->assertSame($small, $large);
    }

    public function test_signup_cohort_covers_the_whole_day_and_nothing_more(): void
    {
        Bus::fake();
        $this->travelTo('2026-12-08 12:00:00');

        $joined = function (string $email, string $at) {
            NewsletterSubscriber::create(['email' => $email])->forceFill(['created_at' => $at])->save();
        };
        $joined('start@example.com', '2026-12-05 00:00:00');
        $joined('end@example.com', '2026-12-05 23:59:59');
        $joined('daybefore@example.com', '2026-12-04 23:59:59');
        $joined('dayafter@example.com', '2026-12-06 00:00:00');

        $campaign = $this->triggeredCampaign();
        $campaign->triggers()->create([
            'type' => CampaignTrigger::TYPE_NEWSLETTER_SIGNUP,
            'offset_days' => 3,
            'offset_direction' => 'after',
            'time_of_day' => '00:00:00',
        ]);

        $this->artisan('campaigns:fire-triggers')->assertSuccessful();

        $emails = $campaign->runs()->firstOrFail()->recipients()->pluck('email')->sort()->values()->all();
        $this->assertSame(['end@example.com', 'start@example.com'], $emails);
    }

    public function test_a_cohort_lists_an_address_once_whatever_its_case(): void
    {
        // Newsletter addresses are stored as typed. MySQL's unique index on the
        // run treats these two as one, so keeping both failed the whole insert.
        Bus::fake();
        foreach (['ada@example.com', 'ADA@Example.com'] as $email) {
            NewsletterSubscriber::create(['email' => $email])
                ->forceFill(['created_at' => now()->subDays(2)])->save();
        }

        $campaign = $this->triggeredCampaign();
        $campaign->triggers()->create([
            'type' => CampaignTrigger::TYPE_NEWSLETTER_SIGNUP,
            'offset_days' => 2,
            'offset_direction' => 'after',
            'time_of_day' => '00:00:00',
        ]);

        $this->artisan('campaigns:fire-triggers')->assertSuccessful();

        $this->assertSame(1, $campaign->runs()->firstOrFail()->recipient_count);
    }

    /* ----------------------------------------------------------------
     | Supporter audiences
     * ---------------------------------------------------------------- */

    public function test_supporter_audience_ignores_case_for_duplicates_and_opt_outs(): void
    {
        $event = $this->event(['capacity' => null]);
        foreach (['ada@example.com', 'ADA@example.com', 'Grace@Example.com'] as $email) {
            EventDonation::create([
                'event_id' => $event->id, 'name' => 'Donor', 'email' => $email,
                'status' => EventDonation::STATUS_CONFIRMED,
            ]);
        }
        NewsletterSubscriber::create(['email' => 'grace@example.com', 'unsubscribed_at' => now()]);

        $people = app(SupporterAudienceResolver::class)->resolve(Campaign::AUDIENCE_PAST_DONORS);

        $this->assertCount(1, $people);
        $this->assertSame('ada', strtolower(strstr($people->first()['email'], '@', true)));
    }

    public function test_supporter_audience_checks_opt_outs_in_batches(): void
    {
        // Past 1,000 addresses the opt-out check splits into several queries
        // instead of one giant IN list (MySQL caps those at 65,535 values).
        $event = $this->event(['capacity' => null]);
        $now = now();
        EventDonation::insert(collect(range(1, 2100))->map(fn ($i) => [
            'event_id' => $event->id,
            'name' => "Donor {$i}",
            'email' => "donor{$i}@example.com",
            'status' => EventDonation::STATUS_CONFIRMED,
            'created_at' => $now,
            'updated_at' => $now,
        ])->all());
        NewsletterSubscriber::create(['email' => 'donor2050@example.com', 'unsubscribed_at' => now()]);

        $people = app(SupporterAudienceResolver::class)->resolve(Campaign::AUDIENCE_PAST_DONORS);

        $this->assertCount(2099, $people);
        $this->assertFalse($people->contains('email', 'donor2050@example.com'));
    }

    /* ----------------------------------------------------------------
     | Indexes
     * ---------------------------------------------------------------- */

    public function test_hot_query_columns_are_indexed(): void
    {
        $this->assertTrue(Schema::hasIndex('newsletter_subscribers', ['created_at']));
        $this->assertTrue(Schema::hasIndex('event_donations', ['created_at']));
        $this->assertTrue(Schema::hasIndex('event_donations', ['questionnaire_invited_at', 'created_at']));
        $this->assertTrue(Schema::hasIndex('event_registrations', ['created_at']));
        $this->assertTrue(Schema::hasIndex('event_registrations', ['email']));
        $this->assertTrue(Schema::hasIndex('essentials_orders', ['paid_at']));
        $this->assertTrue(Schema::hasIndex('essentials_orders', ['needs_attention', 'created_at']));
        $this->assertTrue(Schema::hasIndex('payments', ['status', 'verified_at']));
    }
}
