<?php

namespace Tests\Feature;

use App\Models\Campaign;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\NewsletterSubscriber;
use App\Models\User;
use App\Models\VendorApplication;
use App\Models\VendorProfile;
use App\Models\VendorStallType;
use App\Services\SupporterAudienceResolver;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

/**
 * Phase 4: the overview, the segments, and check-in.
 */
class VendorCommandCentreTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
    }

    protected function admin(): User
    {
        return User::factory()->create(['role' => User::ROLE_ADMIN]);
    }

    protected function event(array $attributes = []): Event
    {
        return Event::create(array_merge([
            'title' => 'Pop Up Market',
            'starts_at' => now()->addMonth(),
            'is_published' => true,
            'vendor_applications_enabled' => true,
        ], $attributes));
    }

    protected function vendor(Event $event, string $status, array $attributes = []): VendorApplication
    {
        static $n = 0;
        $n++;

        $profile = VendorProfile::create([
            'user_id' => User::factory()->create()->id,
            'business_name' => "Business {$n}",
            'contact_name' => "Owner {$n}",
            'email' => "vendor{$n}@example.com",
            'category' => $attributes['category'] ?? 'Fashion & Accessories',
        ]);

        $application = VendorApplication::create([
            'event_id' => $event->id,
            'vendor_profile_id' => $profile->id,
        ] + $attributes);

        $application->forceFill(['status' => $status])->save();

        return $application;
    }

    // -------------------------------------------------------------- overview

    public function test_the_overview_counts_every_group(): void
    {
        $event = $this->event();

        $this->vendor($event, VendorApplication::STATUS_SUBMITTED);
        $this->vendor($event, VendorApplication::STATUS_WAITLISTED);
        $this->vendor($event, VendorApplication::STATUS_AWAITING_PAYMENT);
        $this->vendor($event, VendorApplication::STATUS_PAID);
        $this->vendor($event, VendorApplication::STATUS_CONFIRMED);
        $this->vendor($event, VendorApplication::STATUS_REJECTED);

        EventRegistration::create([
            'event_id' => $event->id,
            'name' => 'A Guest',
            'email' => 'guest@example.com',
        ]);

        $this->actingAs($this->admin())
            ->getJson("/api/admin/events/{$event->slug}/overview")
            ->assertOk()
            ->assertJsonPath('data.vendors.total', 6)
            ->assertJsonPath('data.vendors.submitted', 1)
            ->assertJsonPath('data.vendors.waitlisted', 1)
            // accepted counts everyone who holds a place, not only the
            // literal `accepted` status.
            ->assertJsonPath('data.vendors.accepted', 3)
            ->assertJsonPath('data.vendors.awaiting_payment', 1)
            ->assertJsonPath('data.vendors.paid', 2)
            ->assertJsonPath('data.vendors.rejected', 1)
            ->assertJsonPath('data.guests.registered', 1);
    }

    /**
     * The reason this controller is written as grouped queries. The naive
     * version is ~20 COUNT(*) statements, and this codebase has shipped that
     * bug twice already.
     */
    public function test_the_overview_does_not_fire_a_query_per_number(): void
    {
        $event = $this->event();

        VendorStallType::create([
            'event_id' => $event->id,
            'name' => 'Standard',
            'amount' => 50000,
            'capacity' => 10,
        ]);

        foreach (range(1, 8) as $i) {
            $this->vendor($event, VendorApplication::STATUS_CONFIRMED);
        }

        $admin = $this->admin();

        $queries = 0;
        DB::listen(function () use (&$queries) {
            $queries++;
        });

        $this->actingAs($admin)
            ->getJson("/api/admin/events/{$event->slug}/overview")
            ->assertOk();

        // Generous, and still far below one-per-number. If this trips, someone
        // has added a count inside a loop.
        $this->assertLessThan(
            20,
            $queries,
            "The overview fired {$queries} queries — check for a count inside a loop."
        );
    }

    public function test_the_overview_keeps_payments_and_pledges_apart(): void
    {
        $event = $this->event();

        $this->actingAs($this->admin())
            ->getJson("/api/admin/events/{$event->slug}/overview")
            ->assertOk()
            // Two separate keys, never one merged figure: a pledge is what
            // someone said they would send, a payment is what arrived.
            ->assertJsonStructure(['data' => ['money' => ['payments', 'pledges']]]);
    }

    public function test_the_overview_reports_stall_capacity(): void
    {
        $event = $this->event();

        $tier = VendorStallType::create([
            'event_id' => $event->id,
            'name' => 'Premium Corner',
            'amount' => 90000,
            'capacity' => 3,
        ]);

        $this->vendor($event, VendorApplication::STATUS_PAID, ['assigned_stall_type_id' => $tier->id]);

        $this->actingAs($this->admin())
            ->getJson("/api/admin/events/{$event->slug}/overview")
            ->assertOk()
            ->assertJsonPath('data.stalls.0.taken', 1)
            ->assertJsonPath('data.stalls.0.remaining', 2);
    }

    // ------------------------------------------------------------- audiences

    public function test_the_unpaid_audience_is_the_chase_list(): void
    {
        $event = $this->event();

        $this->vendor($event, VendorApplication::STATUS_AWAITING_PAYMENT);
        $this->vendor($event, VendorApplication::STATUS_ACCEPTED);
        $this->vendor($event, VendorApplication::STATUS_PAID);
        $this->vendor($event, VendorApplication::STATUS_WAITLISTED);

        $people = app(SupporterAudienceResolver::class)
            ->resolve(Campaign::AUDIENCE_VENDOR_UNPAID, $event->id);

        $this->assertCount(2, $people);
    }

    public function test_vendor_audiences_are_scoped_to_their_event(): void
    {
        $first = $this->event(['title' => 'Edition One']);
        $second = $this->event(['title' => 'Edition Two']);

        $this->vendor($first, VendorApplication::STATUS_CONFIRMED);
        $this->vendor($second, VendorApplication::STATUS_CONFIRMED);
        $this->vendor($second, VendorApplication::STATUS_CONFIRMED);

        $resolver = app(SupporterAudienceResolver::class);

        $this->assertCount(
            1,
            $resolver->resolve(Campaign::AUDIENCE_VENDOR_CONFIRMED, $first->id)
        );

        // Past vendors deliberately span editions — that is the retargeting
        // list for a brand new market.
        $this->assertCount(
            3,
            $resolver->resolve(Campaign::AUDIENCE_PAST_VENDORS)
        );
    }

    public function test_vendor_audiences_honour_unsubscribes(): void
    {
        $event = $this->event();
        $application = $this->vendor($event, VendorApplication::STATUS_CONFIRMED);

        NewsletterSubscriber::create([
            'email' => $application->profile->email,
            'unsubscribed_at' => now(),
        ]);

        $people = app(SupporterAudienceResolver::class)
            ->resolve(Campaign::AUDIENCE_VENDOR_CONFIRMED, $event->id);

        $this->assertCount(0, $people);
    }

    public function test_one_business_appears_once_however_many_applications(): void
    {
        $first = $this->event(['title' => 'Edition One']);
        $second = $this->event(['title' => 'Edition Two']);

        $application = $this->vendor($first, VendorApplication::STATUS_CONFIRMED);

        VendorApplication::create([
            'event_id' => $second->id,
            'vendor_profile_id' => $application->vendor_profile_id,
        ])->forceFill(['status' => VendorApplication::STATUS_CONFIRMED])->save();

        $people = app(SupporterAudienceResolver::class)
            ->resolve(Campaign::AUDIENCE_PAST_VENDORS);

        $this->assertCount(1, $people);
    }

    /**
     * "Unpaid vendors" across every edition ever run is not a list anyone means
     * to send to.
     */
    public function test_an_event_scoped_audience_is_rejected_without_an_event(): void
    {
        $this->actingAs($this->admin())
            ->postJson('/api/admin/campaigns', [
                'subject' => 'Please pay',
                'body' => 'Your fee is outstanding.',
                'audience' => Campaign::AUDIENCE_VENDOR_UNPAID,
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['event_id']);
    }

    public function test_a_vendor_campaign_snapshots_its_recipients(): void
    {
        $event = $this->event();
        $this->vendor($event, VendorApplication::STATUS_CONFIRMED);
        $this->vendor($event, VendorApplication::STATUS_CONFIRMED);

        $this->actingAs($this->admin())
            ->postJson('/api/admin/campaigns', [
                'subject' => 'Vendor briefing',
                'body' => 'Setup is from 7am.',
                'audience' => Campaign::AUDIENCE_VENDOR_CONFIRMED,
                'event_id' => $event->id,
            ])
            ->assertCreated()
            ->assertJsonPath('data.recipient_count', 2);
    }

    // -------------------------------------------------------------- check-in

    public function test_checking_in_records_all_three_parties(): void
    {
        $event = $this->event();
        $vendor = $this->vendor($event, VendorApplication::STATUS_CONFIRMED);

        $guest = EventRegistration::create([
            'event_id' => $event->id,
            'name' => 'A Guest',
            'email' => 'guest@example.com',
        ]);

        $this->actingAs($this->admin())
            ->postJson("/api/admin/events/{$event->slug}/check-in", [
                'entries' => [
                    ['type' => 'vendor', 'id' => $vendor->id],
                    ['type' => 'guest', 'id' => $guest->id],
                ],
            ])
            ->assertOk()
            ->assertJsonPath('data.0.status', 'checked_in')
            ->assertJsonPath('data.1.status', 'checked_in');

        $this->assertDatabaseCount('event_check_ins', 2);
    }

    /**
     * A second scan of the same badge must not inflate the attendance figure.
     */
    public function test_a_double_scan_is_a_no_op(): void
    {
        $event = $this->event();
        $vendor = $this->vendor($event, VendorApplication::STATUS_CONFIRMED);

        $payload = ['entries' => [['type' => 'vendor', 'id' => $vendor->id]]];

        $this->actingAs($this->admin())
            ->postJson("/api/admin/events/{$event->slug}/check-in", $payload)
            ->assertOk()
            ->assertJsonPath('data.0.status', 'checked_in');

        $this->actingAs($this->admin())
            ->postJson("/api/admin/events/{$event->slug}/check-in", $payload)
            ->assertOk()
            ->assertJsonPath('data.0.status', 'already');

        $this->assertDatabaseCount('event_check_ins', 1);
    }

    /**
     * One bad id in a synced offline batch must not discard the rest.
     */
    public function test_a_batch_reports_each_row_separately(): void
    {
        $event = $this->event();
        $vendor = $this->vendor($event, VendorApplication::STATUS_CONFIRMED);

        $body = $this->actingAs($this->admin())
            ->postJson("/api/admin/events/{$event->slug}/check-in", [
                'entries' => [
                    ['type' => 'vendor', 'id' => $vendor->id],
                    ['type' => 'vendor', 'id' => 999999],
                ],
            ])
            ->assertOk()
            ->json('data');

        $this->assertSame('checked_in', $body[0]['status']);
        $this->assertSame('not_found', $body[1]['status']);
        $this->assertDatabaseCount('event_check_ins', 1);
    }

    /**
     * An offline scan happened when it happened, not when the signal returned.
     */
    public function test_an_offline_scan_keeps_its_own_timestamp(): void
    {
        $event = $this->event();
        $vendor = $this->vendor($event, VendorApplication::STATUS_CONFIRMED);

        $when = now()->subHours(2)->startOfSecond();

        $this->actingAs($this->admin())
            ->postJson("/api/admin/events/{$event->slug}/check-in", [
                'entries' => [[
                    'type' => 'vendor',
                    'id' => $vendor->id,
                    'method' => 'manual',
                    'checked_in_at' => $when->toIso8601String(),
                ]],
            ])
            ->assertOk();

        $this->assertDatabaseHas('event_check_ins', [
            'checkable_id' => $vendor->id,
            'method' => 'manual',
            'checked_in_at' => $when->toDateTimeString(),
        ]);
    }

    public function test_a_vendor_from_another_event_cannot_be_checked_in(): void
    {
        $event = $this->event(['title' => 'Edition One']);
        $other = $this->vendor($this->event(['title' => 'Edition Two']), VendorApplication::STATUS_CONFIRMED);

        $this->actingAs($this->admin())
            ->postJson("/api/admin/events/{$event->slug}/check-in", [
                'entries' => [['type' => 'vendor', 'id' => $other->id]],
            ])
            ->assertOk()
            ->assertJsonPath('data.0.status', 'not_found');

        $this->assertDatabaseCount('event_check_ins', 0);
    }

    public function test_the_roster_reports_who_has_arrived(): void
    {
        $event = $this->event();
        $vendor = $this->vendor($event, VendorApplication::STATUS_CONFIRMED);

        $this->actingAs($this->admin())
            ->postJson("/api/admin/events/{$event->slug}/check-in", [
                'entries' => [['type' => 'vendor', 'id' => $vendor->id]],
            ])
            ->assertOk();

        $this->actingAs($this->admin())
            ->getJson("/api/admin/events/{$event->slug}/check-in/roster?type=vendor")
            ->assertOk()
            ->assertJsonPath('data.0.checked_in', true);
    }

    public function test_a_normal_user_cannot_check_anyone_in(): void
    {
        $event = $this->event();

        $this->actingAs(User::factory()->create())
            ->postJson("/api/admin/events/{$event->slug}/check-in", [
                'entries' => [['type' => 'guest', 'id' => 1]],
            ])
            ->assertForbidden();
    }

    // ----------------------------------------------------------------- stats

    public function test_vendor_stats_report_the_returning_rate(): void
    {
        $first = $this->event(['title' => 'Edition One']);
        $second = $this->event(['title' => 'Edition Two']);

        // One business trades twice, another once — a 50% returning rate.
        $repeat = $this->vendor($first, VendorApplication::STATUS_CONFIRMED);
        VendorApplication::create([
            'event_id' => $second->id,
            'vendor_profile_id' => $repeat->vendor_profile_id,
        ])->forceFill(['status' => VendorApplication::STATUS_CONFIRMED])->save();

        $this->vendor($second, VendorApplication::STATUS_CONFIRMED);

        $this->actingAs($this->admin())
            ->getJson('/api/admin/vendor-stats')
            ->assertOk()
            ->assertJsonPath('data.businesses_traded', 2)
            ->assertJsonPath('data.returning_businesses', 1)
            ->assertJsonPath('data.returning_rate', 50);
    }
}
