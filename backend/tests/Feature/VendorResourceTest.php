<?php

namespace Tests\Feature;

use App\Models\Event;
use App\Models\EventVendorResource;
use App\Models\MediaAsset;
use App\Models\User;
use App\Models\VendorApplication;
use App\Models\VendorProfile;
use App\Models\VendorStallType;
use App\Services\VendorApplicationStateMachine;
use App\Services\VendorChecklistBuilder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

/**
 * The paid-vendor surface: checklist, marketing kit, guide, agreement.
 *
 * The access tests matter most. The dashboard renders locked resources greyed
 * out as a courtesy, but that is decoration — a vendor who has not paid must not
 * be able to fetch the file by calling the API directly.
 */
class VendorResourceTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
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

    /**
     * An application in whatever state the test needs, owned by a real user.
     *
     * @return array{0: VendorApplication, 1: User, 2: Event}
     */
    protected function application(string $status = VendorApplication::STATUS_ACCEPTED, array $eventAttributes = []): array
    {
        static $n = 0;
        $n++;

        $user = User::factory()->create();
        $event = $this->event($eventAttributes);

        $tier = VendorStallType::create([
            'event_id' => $event->id,
            'name' => 'Standard Table',
            'amount' => 50000,
        ]);

        $profile = VendorProfile::create([
            'user_id' => $user->id,
            'business_name' => "Business {$n}",
            'contact_name' => "Owner {$n}",
            'email' => "vendor{$n}@example.com",
        ]);

        $application = VendorApplication::create([
            'event_id' => $event->id,
            'vendor_profile_id' => $profile->id,
            'assigned_stall_type_id' => $tier->id,
        ]);

        $application->forceFill(['status' => $status])->save();

        return [$application, $user, $event];
    }

    protected function resource(Event $event, array $attributes = []): EventVendorResource
    {
        $asset = MediaAsset::create([
            'path' => 'media/flyer.pdf',
            'original_name' => 'flyer.pdf',
            'mime' => 'application/pdf',
            'kind' => 'document',
            'size' => 1024,
        ]);

        return EventVendorResource::create(array_merge([
            'event_id' => $event->id,
            'media_asset_id' => $asset->id,
            'kind' => EventVendorResource::KIND_FLYER,
            'title' => 'Official event flyer',
        ], $attributes));
    }

    // ------------------------------------------------------------- the gate

    /**
     * The most important test in Phase 3.
     */
    public function test_an_unpaid_vendor_cannot_fetch_resources(): void
    {
        [$application, $user, $event] = $this->application(VendorApplication::STATUS_ACCEPTED);
        $this->resource($event);

        $this->actingAs($user)
            ->getJson("/api/vendor/applications/{$application->id}/resources")
            ->assertForbidden();
    }

    public function test_a_paid_vendor_can_fetch_resources(): void
    {
        [$application, $user, $event] = $this->application(VendorApplication::STATUS_PAID);
        $this->resource($event);

        $this->actingAs($user)
            ->getJson("/api/vendor/applications/{$application->id}/resources")
            ->assertOk()
            ->assertJsonPath('data.0.title', 'Official event flyer')
            ->assertJsonPath('data.0.unlocked', true);
    }

    public function test_an_unpaid_vendor_cannot_download_a_file(): void
    {
        [$application, $user, $event] = $this->application(VendorApplication::STATUS_AWAITING_PAYMENT);
        $resource = $this->resource($event);

        $this->actingAs($user)
            ->postJson("/api/vendor/applications/{$application->id}/resources/{$resource->id}/download")
            ->assertForbidden();

        $this->assertDatabaseCount('vendor_resource_downloads', 0);
    }

    public function test_an_unpaid_vendor_cannot_read_the_guide(): void
    {
        [$application, $user] = $this->application(
            VendorApplication::STATUS_ACCEPTED,
            ['vendor_guide' => 'Setup is from 7am. Parking is behind the hall.'],
        );

        $this->actingAs($user)
            ->getJson("/api/vendor/applications/{$application->id}/guide")
            ->assertForbidden();
    }

    /**
     * The dashboard is allowed to say a resource EXISTS — hiding it entirely
     * makes the feature look broken — but it must never hand over the URL.
     */
    public function test_the_dashboard_lists_locked_resources_without_their_urls(): void
    {
        [, $user, $event] = $this->application(VendorApplication::STATUS_ACCEPTED);
        $this->resource($event);

        $body = $this->actingAs($user)
            ->getJson('/api/vendor/dashboard')
            ->assertOk()
            ->json('data');

        $this->assertSame('Official event flyer', $body['resources'][0]['title']);
        $this->assertFalse($body['resources'][0]['unlocked']);
        $this->assertNull($body['resources'][0]['url']);
        $this->assertNull($body['guide']['guide']);
    }

    public function test_a_vendor_cannot_download_a_resource_from_another_edition(): void
    {
        [$application, $user] = $this->application(VendorApplication::STATUS_PAID);
        $otherEvent = $this->event(['title' => 'Different Edition']);
        $foreign = $this->resource($otherEvent);

        $this->actingAs($user)
            ->postJson("/api/vendor/applications/{$application->id}/resources/{$foreign->id}/download")
            ->assertNotFound();
    }

    public function test_another_vendor_cannot_read_someone_elses_resources(): void
    {
        [$application, , $event] = $this->application(VendorApplication::STATUS_PAID);
        $this->resource($event);

        $this->actingAs(User::factory()->create())
            ->getJson("/api/vendor/applications/{$application->id}/resources")
            ->assertForbidden();
    }

    /**
     * The guide is paid-gated, so it must not leak through the PUBLIC event
     * endpoint — which would route straight past VendorResourceController.
     */
    public function test_the_public_event_endpoint_never_exposes_the_guide(): void
    {
        [, , $event] = $this->application(
            VendorApplication::STATUS_PAID,
            [
                'vendor_guide' => 'Setup is from 7am.',
                'agreement_body' => 'Vendors must staff their stall.',
            ],
        );

        $body = $this->getJson("/api/events/{$event->slug}")
            ->assertOk()
            ->json('data');

        $this->assertArrayNotHasKey('vendor_guide', $body);
        $this->assertArrayNotHasKey('agreement_body', $body);
        $this->assertStringNotContainsString('Setup is from 7am', json_encode($body));
    }

    public function test_an_admin_does_see_the_guide_on_the_event(): void
    {
        [, , $event] = $this->application(
            VendorApplication::STATUS_PAID,
            ['vendor_guide' => 'Setup is from 7am.'],
        );

        $this->actingAs(User::factory()->create(['role' => User::ROLE_ADMIN]))
            ->getJson("/api/admin/events/{$event->slug}")
            ->assertOk()
            ->assertJsonPath('data.vendor_guide', 'Setup is from 7am.');
    }

    // ------------------------------------------------------------- downloads

    public function test_downloading_records_the_fact_and_returns_a_url(): void
    {
        [$application, $user, $event] = $this->application(VendorApplication::STATUS_PAID);
        $resource = $this->resource($event);

        $this->actingAs($user)
            ->postJson("/api/vendor/applications/{$application->id}/resources/{$resource->id}/download")
            ->assertOk()
            ->assertJsonStructure(['data' => ['url', 'title']]);

        $this->assertDatabaseHas('vendor_resource_downloads', [
            'vendor_application_id' => $application->id,
            'event_vendor_resource_id' => $resource->id,
        ]);
    }

    /**
     * Coming back for the flyer a second time is a real event, not a duplicate
     * to be collapsed.
     */
    public function test_downloading_twice_records_both(): void
    {
        [$application, $user, $event] = $this->application(VendorApplication::STATUS_PAID);
        $resource = $this->resource($event);

        $url = "/api/vendor/applications/{$application->id}/resources/{$resource->id}/download";

        $this->actingAs($user)->postJson($url)->assertOk();
        $this->actingAs($user)->postJson($url)->assertOk();

        $this->assertDatabaseCount('vendor_resource_downloads', 2);
    }

    /**
     * Removing a file from the kit must not rewrite the history of who took it.
     */
    public function test_removing_a_resource_keeps_the_download_record(): void
    {
        [$application, $user, $event] = $this->application(VendorApplication::STATUS_PAID);
        $resource = $this->resource($event);

        $this->actingAs($user)
            ->postJson("/api/vendor/applications/{$application->id}/resources/{$resource->id}/download")
            ->assertOk();

        $this->actingAs(User::factory()->create(['role' => User::ROLE_ADMIN]))
            ->deleteJson("/api/admin/vendor-resources/{$resource->id}")
            ->assertOk();

        $this->assertDatabaseCount('vendor_resource_downloads', 1);
        $this->assertDatabaseHas('vendor_resource_downloads', [
            'vendor_application_id' => $application->id,
            'event_vendor_resource_id' => null,
        ]);
    }

    // ------------------------------------------------------------- checklist

    public function test_the_checklist_tracks_state(): void
    {
        [$application] = $this->application(VendorApplication::STATUS_PAID);

        $items = collect(app(VendorChecklistBuilder::class)->build($application))
            ->keyBy('key');

        $this->assertTrue($items['reviewed']['complete']);
        $this->assertTrue($items['offered']['complete']);
        $this->assertTrue($items['paid']['complete']);
        $this->assertFalse($items['confirmed']['complete']);
    }

    /**
     * The argument for computing rather than storing: an admin reversing a
     * decision must be reflected immediately, with no list to keep in sync.
     */
    public function test_the_checklist_reverts_when_a_decision_is_reversed(): void
    {
        [$application] = $this->application(VendorApplication::STATUS_PAID);
        $builder = app(VendorChecklistBuilder::class);

        $before = collect($builder->build($application))->keyBy('key');
        $this->assertTrue($before['paid']['complete']);

        app(VendorApplicationStateMachine::class)->transition(
            $application,
            VendorApplication::STATUS_CANCELLED,
            User::factory()->create(['role' => User::ROLE_ADMIN]),
            note: 'Vendor pulled out after paying.',
        );

        $after = collect($builder->build($application->refresh()))->keyBy('key');

        $this->assertFalse($after['paid']['complete']);
    }

    public function test_the_agreement_item_only_appears_when_there_is_an_agreement(): void
    {
        [$without] = $this->application(VendorApplication::STATUS_PAID);
        [$with] = $this->application(
            VendorApplication::STATUS_PAID,
            ['agreement_body' => 'Vendors must staff their stall for the full day.'],
        );

        $builder = app(VendorChecklistBuilder::class);

        $keys = fn ($a) => collect($builder->build($a))->pluck('key')->all();

        $this->assertNotContains('agreement', $keys($without));
        $this->assertContains('agreement', $keys($with->load('event')));
    }

    public function test_the_checklist_marks_the_kit_collected_after_a_download(): void
    {
        [$application, $user, $event] = $this->application(VendorApplication::STATUS_PAID);
        $resource = $this->resource($event);

        $builder = app(VendorChecklistBuilder::class);

        $before = collect($builder->build($application))->keyBy('key');
        $this->assertFalse($before['resources']['complete']);

        $this->actingAs($user)
            ->postJson("/api/vendor/applications/{$application->id}/resources/{$resource->id}/download")
            ->assertOk();

        $after = collect($builder->build($application))->keyBy('key');
        $this->assertTrue($after['resources']['complete']);
    }

    // ------------------------------------------------------------- agreement

    public function test_accepting_the_agreement_records_the_version(): void
    {
        [$application, $user] = $this->application(
            VendorApplication::STATUS_PAID,
            ['agreement_body' => 'Terms v2.', 'agreement_version' => '2'],
        );

        $this->actingAs($user)
            ->postJson("/api/vendor/applications/{$application->id}/accept-agreement", [
                'accepted' => true,
            ])
            ->assertOk();

        $application->refresh();

        $this->assertSame('2', $application->agreement_version);
        $this->assertNotNull($application->agreement_accepted_at);
    }

    /**
     * Publishing a new version must not silently un-accept people who already
     * agreed — the admin sees the mismatch and decides what it means.
     */
    public function test_bumping_the_agreement_version_does_not_clear_an_acceptance(): void
    {
        [$application, $user, $event] = $this->application(
            VendorApplication::STATUS_PAID,
            ['agreement_body' => 'Terms v1.', 'agreement_version' => '1'],
        );

        $this->actingAs($user)
            ->postJson("/api/vendor/applications/{$application->id}/accept-agreement", [
                'accepted' => true,
            ])
            ->assertOk();

        $this->actingAs(User::factory()->create(['role' => User::ROLE_ADMIN]))
            ->putJson("/api/admin/events/{$event->slug}/vendor-guide", [
                'agreement_body' => 'Terms v2.',
                'agreement_version' => '2',
            ])
            ->assertOk();

        $application->refresh();

        $this->assertNotNull($application->agreement_accepted_at);
        $this->assertSame('1', $application->agreement_version);
    }

    public function test_an_unpaid_vendor_cannot_accept_the_agreement(): void
    {
        [$application, $user] = $this->application(
            VendorApplication::STATUS_ACCEPTED,
            ['agreement_body' => 'Terms.'],
        );

        $this->actingAs($user)
            ->postJson("/api/vendor/applications/{$application->id}/accept-agreement", [
                'accepted' => true,
            ])
            ->assertForbidden();
    }

    // ------------------------------------------------------------- dashboard

    /**
     * One request, not five — this is the most-loaded authenticated page.
     */
    public function test_the_dashboard_returns_everything_in_one_response(): void
    {
        [, $user, $event] = $this->application(VendorApplication::STATUS_PAID);
        $this->resource($event);

        $this->actingAs($user)
            ->getJson('/api/vendor/dashboard')
            ->assertOk()
            ->assertJsonStructure([
                'data' => [
                    'profiles',
                    'applications',
                    'current',
                    'checklist',
                    'resources',
                    'guide',
                ],
            ]);
    }

    public function test_the_dashboard_is_empty_but_valid_for_a_new_account(): void
    {
        $this->actingAs(User::factory()->create())
            ->getJson('/api/vendor/dashboard')
            ->assertOk()
            ->assertJsonPath('data.current', null)
            ->assertJsonPath('data.checklist', [])
            ->assertJsonPath('data.resources', []);
    }

    // ----------------------------------------------------------------- admin

    public function test_an_admin_can_curate_the_kit(): void
    {
        [, , $event] = $this->application(VendorApplication::STATUS_PAID);

        $asset = MediaAsset::create([
            'path' => 'media/promo.mp4',
            'mime' => 'video/mp4',
            'kind' => 'video',
            'size' => 8_000_000,
        ]);

        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        $this->actingAs($admin)
            ->postJson("/api/admin/events/{$event->slug}/vendor-resources", [
                'media_asset_id' => $asset->id,
                'kind' => EventVendorResource::KIND_VIDEO,
                'title' => 'Promo video',
            ])
            ->assertCreated();

        $this->actingAs($admin)
            ->getJson("/api/admin/events/{$event->slug}/vendor-resources")
            ->assertOk()
            ->assertJsonPath('data.0.title', 'Promo video')
            ->assertJsonPath('data.0.downloads_count', 0);
    }

    public function test_a_normal_user_cannot_curate_the_kit(): void
    {
        [, $user, $event] = $this->application(VendorApplication::STATUS_PAID);

        $this->actingAs($user)
            ->getJson("/api/admin/events/{$event->slug}/vendor-resources")
            ->assertForbidden();
    }
}
