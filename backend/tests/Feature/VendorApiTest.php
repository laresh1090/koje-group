<?php

namespace Tests\Feature;

use App\Models\Event;
use App\Models\User;
use App\Models\VendorApplication;
use App\Models\VendorProfile;
use App\Models\VendorStallType;
use App\Policies\VendorProfilePolicy;
use Database\Seeders\FormDefinitionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

/**
 * The vendor HTTP surface: ownership, the apply flow, and the admin console.
 *
 * The authorization tests here matter more than the happy paths — this is the
 * first part of the API where one ordinary user could read another's data.
 */
class VendorApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(FormDefinitionSeeder::class);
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

    protected function profileFor(User $user, array $attributes = []): VendorProfile
    {
        static $n = 0;
        $n++;

        return VendorProfile::create(array_merge([
            'user_id' => $user->id,
            'business_name' => "Business {$n}",
            'contact_name' => "Owner {$n}",
            'email' => "vendor{$n}@example.com",
        ], $attributes));
    }

    // ------------------------------------------------------------------ public

    public function test_vendor_info_reports_the_window_and_the_tiers(): void
    {
        $event = $this->event();
        VendorStallType::create([
            'event_id' => $event->id,
            'name' => 'Standard Table',
            'amount' => 50000,
            'capacity' => 5,
        ]);

        $this->getJson("/api/events/{$event->slug}/vendor-info")
            ->assertOk()
            ->assertJsonPath('data.accepts_applications', true)
            ->assertJsonPath('data.stall_types.0.name', 'Standard Table')
            ->assertJsonPath('data.stall_types.0.has_room', true);
    }

    /**
     * Exact scarcity is admin-only: publishing "2 left" invites gaming, and a
     * vendor's decision does not improve for knowing the number.
     */
    public function test_public_tiers_hide_capacity_numbers(): void
    {
        $event = $this->event();
        VendorStallType::create([
            'event_id' => $event->id,
            'name' => 'Premium Corner',
            'amount' => 90000,
            'capacity' => 3,
        ]);

        $response = $this->getJson("/api/events/{$event->slug}/vendor-info")->assertOk();

        $tier = $response->json('data.stall_types.0');

        $this->assertArrayNotHasKey('capacity', $tier);
        $this->assertArrayNotHasKey('occupied_count', $tier);
        $this->assertArrayNotHasKey('remaining', $tier);
    }

    public function test_an_unpublished_event_has_no_vendor_info(): void
    {
        $event = $this->event(['is_published' => false]);

        $this->getJson("/api/events/{$event->slug}/vendor-info")->assertNotFound();
    }

    public function test_vendor_info_reports_a_disabled_event_as_closed(): void
    {
        $event = $this->event(['vendor_applications_enabled' => false]);

        $this->getJson("/api/events/{$event->slug}/vendor-info")
            ->assertOk()
            ->assertJsonPath('data.accepts_applications', false)
            ->assertJsonPath('data.closed_reason', 'disabled');
    }

    // --------------------------------------------------------------- ownership

    public function test_a_vendor_cannot_read_another_vendors_profile(): void
    {
        $mine = $this->profileFor(User::factory()->create());
        $intruder = User::factory()->create();

        $this->actingAs($intruder)
            ->getJson("/api/vendor/profiles/{$mine->slug}")
            ->assertForbidden();
    }

    public function test_a_vendor_cannot_edit_another_vendors_profile(): void
    {
        $mine = $this->profileFor(User::factory()->create());
        $intruder = User::factory()->create();

        $this->actingAs($intruder)
            ->putJson("/api/vendor/profiles/{$mine->slug}", [
                'business_name' => 'Hijacked',
                'contact_name' => 'Someone Else',
                'email' => 'someone@example.com',
            ])
            ->assertForbidden();
    }

    public function test_a_vendor_only_lists_their_own_profiles(): void
    {
        $user = User::factory()->create();
        $this->profileFor($user);
        $this->profileFor(User::factory()->create());

        $this->actingAs($user)
            ->getJson('/api/vendor/profiles')
            ->assertOk()
            ->assertJsonCount(1, 'data');
    }

    public function test_profiles_per_account_are_capped(): void
    {
        $user = User::factory()->create();

        for ($i = 0; $i < VendorProfilePolicy::MAX_PER_USER; $i++) {
            $this->profileFor($user);
        }

        $this->actingAs($user)
            ->postJson('/api/vendor/profiles', [
                'business_name' => 'One Too Many',
                'contact_name' => 'Owner',
                'email' => 'toomany@example.com',
            ])
            ->assertForbidden();
    }

    // ------------------------------------------------------------------- apply

    public function test_a_vendor_can_apply_and_submit(): void
    {
        $user = User::factory()->create();
        $profile = $this->profileFor($user);
        $event = $this->event();
        $tier = VendorStallType::create([
            'event_id' => $event->id,
            'name' => 'Standard Table',
            'amount' => 50000,
        ]);

        $created = $this->actingAs($user)
            ->postJson('/api/vendor/applications', [
                'event_id' => $event->id,
                'vendor_profile_id' => $profile->id,
                'requested_stall_type_id' => $tier->id,
                'answers' => [
                    'products' => 'Hand-poured candles',
                    'price_range' => '5k_20k',
                    'needs_electricity' => 'no',
                ],
            ])
            ->assertCreated()
            ->json('data');

        $this->assertSame(VendorApplication::STATUS_DRAFT, $created['status']);

        $this->actingAs($user)
            ->postJson("/api/vendor/applications/{$created['id']}/submit")
            ->assertOk()
            ->assertJsonPath('data.status', VendorApplication::STATUS_SUBMITTED);

        // The per-edition answers went through the shared form handler.
        $this->assertDatabaseHas('form_submission_answers', [
            'field_slug' => 'products',
            'value' => 'Hand-poured candles',
        ]);
    }

    /**
     * A draft is allowed to be incomplete — otherwise a vendor could not put the
     * application down and come back to it.
     */
    public function test_a_draft_can_be_saved_with_missing_answers(): void
    {
        $user = User::factory()->create();
        $profile = $this->profileFor($user);

        $this->actingAs($user)
            ->postJson('/api/vendor/applications', [
                'event_id' => $this->event()->id,
                'vendor_profile_id' => $profile->id,
                'answers' => ['products' => 'Still deciding'],
            ])
            ->assertCreated()
            ->assertJsonPath('data.status', VendorApplication::STATUS_DRAFT);
    }

    /**
     * ...but the rules bite on the way out. The required questions are the
     * admin's, read live from the form definition, so this stays correct when
     * they change the questions.
     */
    public function test_submitting_an_incomplete_application_is_rejected(): void
    {
        $user = User::factory()->create();
        $profile = $this->profileFor($user);

        $created = $this->actingAs($user)
            ->postJson('/api/vendor/applications', [
                'event_id' => $this->event()->id,
                'vendor_profile_id' => $profile->id,
                'answers' => ['products' => 'Candles'],
            ])
            ->assertCreated()
            ->json('data');

        $this->actingAs($user)
            ->postJson("/api/vendor/applications/{$created['id']}/submit")
            ->assertStatus(422)
            ->assertJsonValidationErrors(['price_range', 'needs_electricity']);

        // Completing the answers then lets it through.
        $this->actingAs($user)
            ->putJson("/api/vendor/applications/{$created['id']}", [
                'answers' => [
                    'products' => 'Candles',
                    'price_range' => '5k_20k',
                    'needs_electricity' => 'no',
                ],
            ])
            ->assertOk();

        $this->actingAs($user)
            ->postJson("/api/vendor/applications/{$created['id']}/submit")
            ->assertOk()
            ->assertJsonPath('data.status', VendorApplication::STATUS_SUBMITTED);
    }

    /**
     * One business per edition — but a person running two businesses gets two
     * applications, which is the whole reason the constraint is on the profile.
     */
    public function test_the_same_business_cannot_apply_twice_but_a_second_business_can(): void
    {
        $user = User::factory()->create();
        $first = $this->profileFor($user);
        $second = $this->profileFor($user);
        $event = $this->event();

        $payload = fn (VendorProfile $p) => [
            'event_id' => $event->id,
            'vendor_profile_id' => $p->id,
        ];

        $this->actingAs($user)->postJson('/api/vendor/applications', $payload($first))->assertCreated();

        $this->actingAs($user)
            ->postJson('/api/vendor/applications', $payload($first))
            ->assertStatus(422);

        $this->actingAs($user)->postJson('/api/vendor/applications', $payload($second))->assertCreated();
    }

    public function test_applying_to_a_closed_event_is_rejected(): void
    {
        $user = User::factory()->create();
        $profile = $this->profileFor($user);
        $event = $this->event(['vendor_applications_enabled' => false]);

        $this->actingAs($user)
            ->postJson('/api/vendor/applications', [
                'event_id' => $event->id,
                'vendor_profile_id' => $profile->id,
            ])
            ->assertStatus(422);
    }

    public function test_a_vendor_cannot_apply_using_someone_elses_business(): void
    {
        $theirs = $this->profileFor(User::factory()->create());
        $intruder = User::factory()->create();

        $this->actingAs($intruder)
            ->postJson('/api/vendor/applications', [
                'event_id' => $this->event()->id,
                'vendor_profile_id' => $theirs->id,
            ])
            ->assertForbidden();
    }

    // ------------------------------------------------------------- leak guards

    /**
     * The most important authorization test in Phase 1.
     *
     * `admin_notes` and the transition history hold reasoning written by admins
     * for admins. A rejected vendor receiving the private sentence about their
     * own application is a real harm, so this asserts the keys are ABSENT —
     * a null value would be one serializer edit away from carrying the content.
     */
    public function test_the_vendor_view_never_carries_admin_notes_or_history(): void
    {
        $user = User::factory()->create();
        $profile = $this->profileFor($user);
        $event = $this->event();

        $application = VendorApplication::create([
            'event_id' => $event->id,
            'vendor_profile_id' => $profile->id,
        ]);
        $application->update(['admin_notes' => 'Too similar to three other stalls.']);

        $body = $this->actingAs($user)
            ->getJson("/api/vendor/applications/{$application->id}")
            ->assertOk()
            ->json('data');

        $this->assertArrayNotHasKey('admin_notes', $body);
        $this->assertArrayNotHasKey('transitions', $body);
        $this->assertStringNotContainsString('Too similar', json_encode($body));
    }

    public function test_the_vendor_profile_view_never_carries_internal_notes(): void
    {
        $user = User::factory()->create();
        $profile = $this->profileFor($user);
        $profile->update(['internal_notes' => 'Difficult to reach last edition.']);

        $body = $this->actingAs($user)
            ->getJson("/api/vendor/profiles/{$profile->slug}")
            ->assertOk()
            ->json('data');

        $this->assertArrayNotHasKey('internal_notes', $body);
        $this->assertStringNotContainsString('Difficult to reach', json_encode($body));
    }

    public function test_a_normal_user_cannot_reach_the_admin_console(): void
    {
        $this->actingAs(User::factory()->create())
            ->getJson('/api/admin/vendor-applications')
            ->assertForbidden();
    }

    // ------------------------------------------------------------------- admin

    public function test_an_admin_can_accept_with_a_tier_and_see_the_fee(): void
    {
        $event = $this->event();
        $tier = VendorStallType::create([
            'event_id' => $event->id,
            'name' => 'Premium Corner',
            'amount' => 90000,
        ]);

        $profile = $this->profileFor(User::factory()->create());
        $application = VendorApplication::create([
            'event_id' => $event->id,
            'vendor_profile_id' => $profile->id,
        ]);
        $application->forceFill(['status' => VendorApplication::STATUS_SUBMITTED])->save();

        $this->actingAs($this->admin())
            ->postJson("/api/admin/vendor-applications/{$application->id}/transition", [
                'to' => VendorApplication::STATUS_ACCEPTED,
                'stall_type_id' => $tier->id,
            ])
            ->assertOk()
            ->assertJsonPath('data.fee', '90000.00')
            ->assertJsonPath('data.status', VendorApplication::STATUS_AWAITING_PAYMENT);
    }

    public function test_the_admin_view_does_carry_notes_and_history(): void
    {
        $profile = $this->profileFor(User::factory()->create());
        $application = VendorApplication::create([
            'event_id' => $this->event()->id,
            'vendor_profile_id' => $profile->id,
        ]);
        $application->update(['admin_notes' => 'Strong product photos.']);

        $this->actingAs($this->admin())
            ->getJson("/api/admin/vendor-applications/{$application->id}")
            ->assertOk()
            ->assertJsonPath('data.admin_notes', 'Strong product photos.')
            ->assertJsonStructure(['data' => ['transitions']]);
    }

    public function test_bulk_transition_reports_successes_and_failures_separately(): void
    {
        $event = $this->event();
        $tier = VendorStallType::create([
            'event_id' => $event->id,
            'name' => 'Standard',
            'amount' => 10000,
            'capacity' => 1,
        ]);

        $ids = collect(range(1, 2))->map(function () use ($event) {
            $application = VendorApplication::create([
                'event_id' => $event->id,
                'vendor_profile_id' => $this->profileFor(User::factory()->create())->id,
            ]);
            $application->forceFill(['status' => VendorApplication::STATUS_SUBMITTED])->save();

            return $application->id;
        })->all();

        // Only one slot exists, so the second must fail without discarding the
        // first — a batch of forty decisions cannot be lost to one full tier.
        $body = $this->actingAs($this->admin())
            ->postJson('/api/admin/vendor-applications/bulk-transition', [
                'ids' => $ids,
                'to' => VendorApplication::STATUS_ACCEPTED,
                'stall_type_id' => $tier->id,
            ])
            ->assertOk()
            ->json();

        $this->assertCount(1, $body['succeeded']);
        $this->assertCount(1, $body['failed']);
    }

    public function test_a_stall_type_with_applications_cannot_be_deleted(): void
    {
        $event = $this->event();
        $tier = VendorStallType::create([
            'event_id' => $event->id,
            'name' => 'Standard',
            'amount' => 10000,
        ]);

        VendorApplication::create([
            'event_id' => $event->id,
            'vendor_profile_id' => $this->profileFor(User::factory()->create())->id,
            'assigned_stall_type_id' => $tier->id,
        ]);

        $this->actingAs($this->admin())
            ->deleteJson("/api/admin/stall-types/{$tier->id}")
            ->assertStatus(422);
    }

    public function test_capacity_cannot_be_cut_below_what_is_already_taken(): void
    {
        $event = $this->event();
        $tier = VendorStallType::create([
            'event_id' => $event->id,
            'name' => 'Standard',
            'amount' => 10000,
            'capacity' => 5,
        ]);

        foreach (range(1, 2) as $i) {
            VendorApplication::create([
                'event_id' => $event->id,
                'vendor_profile_id' => $this->profileFor(User::factory()->create())->id,
                'assigned_stall_type_id' => $tier->id,
            ])->forceFill(['status' => VendorApplication::STATUS_PAID])->save();
        }

        $this->actingAs($this->admin())
            ->putJson("/api/admin/stall-types/{$tier->id}", [
                'name' => 'Standard',
                'amount' => 10000,
                'capacity' => 1,
            ])
            ->assertStatus(422);
    }

    public function test_vendor_history_groups_money_by_currency(): void
    {
        $profile = $this->profileFor(User::factory()->create());

        VendorApplication::create([
            'event_id' => $this->event()->id,
            'vendor_profile_id' => $profile->id,
            'fee_amount' => 50000,
            'fee_currency' => 'NGN',
        ])->forceFill(['status' => VendorApplication::STATUS_CONFIRMED])->save();

        $this->actingAs($this->admin())
            ->getJson("/api/admin/vendor-profiles/{$profile->slug}/history")
            ->assertOk()
            ->assertJsonPath('data.total_confirmed', 1)
            ->assertJsonPath('data.paid_by_currency.NGN', 50000);
    }
}
