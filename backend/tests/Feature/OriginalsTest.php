<?php

namespace Tests\Feature;

use App\Mail\OriginalsOrderReceived;
use App\Models\OriginalsCollection;
use App\Models\OriginalsMeasurementField;
use App\Models\OriginalsOrder;
use App\Models\OriginalsOrderFile;
use App\Models\OriginalsOutfit;
use App\Models\User;
use Database\Seeders\OriginalsCatalogueSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Koje Originals: the public shop, placing orders, and the admin desk.
 */
class OriginalsTest extends TestCase
{
    use RefreshDatabase;

    protected OriginalsOutfit $outfit;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        Storage::fake(OriginalsOrderFile::DISK);

        $this->seed(OriginalsCatalogueSeeder::class);
        $this->outfit = OriginalsOutfit::where('name', 'Midnight Senator')->firstOrFail();
    }

    /** Every measurement a men's outfit needs, filled in. */
    protected function menMeasurements(): array
    {
        return OriginalsMeasurementField::active()->get()
            ->filter(fn ($f) => $f->appliesTo('men'))
            ->mapWithKeys(fn ($f) => [$f->key => 50])
            ->all();
    }

    protected function order(array $extra = []): array
    {
        return [
            'fabric_id' => $this->outfit->fabrics()->first()->id,
            'measurement_method' => 'enter',
            'unit' => 'cm',
            'measurements' => $this->menMeasurements(),
            'name' => 'Ada Obi',
            'email' => 'ada@example.com',
            'phone' => '+2348012345678',
            ...$extra,
        ];
    }

    public function test_catalogue_lists_only_visible_outfits(): void
    {
        $this->outfit->update(['is_published' => false]);

        $res = $this->getJson('/api/originals/catalogue')->assertOk();

        $this->assertCount(3, $res->json('collections'));
        $slugs = collect($res->json('outfits'))->pluck('slug');
        $this->assertNotContains($this->outfit->slug, $slugs);
        $this->assertSame(24, $slugs->count());
    }

    public function test_an_unpublished_outfit_is_not_found_or_orderable(): void
    {
        $this->outfit->update(['is_published' => false]);

        $this->getJson("/api/originals/outfits/{$this->outfit->slug}")->assertNotFound();
        $this->postJson("/api/originals/outfits/{$this->outfit->slug}/orders", $this->order())->assertNotFound();
    }

    public function test_a_hidden_collection_hides_its_outfits(): void
    {
        $this->outfit->collection->update(['is_active' => false]);

        $this->getJson("/api/originals/outfits/{$this->outfit->slug}")->assertNotFound();
    }

    public function test_guide_returns_measurements_and_no_video_by_default(): void
    {
        $this->getJson('/api/originals/guide')
            ->assertOk()
            ->assertJsonCount(13, 'measurement_fields')
            ->assertJsonPath('video', null);
    }

    public function test_guest_can_order_with_entered_measurements(): void
    {
        $res = $this->postJson("/api/originals/outfits/{$this->outfit->slug}/orders", $this->order([
            'custom_measurements' => [['name' => 'Wrist', 'value' => 17]],
        ]))->assertCreated();

        $order = OriginalsOrder::firstOrFail();
        $this->assertSame($res->json('data.reference'), $order->reference);
        $this->assertStringStartsWith('KO-', $order->reference);
        $this->assertSame('Midnight Senator', $order->outfit_name);
        $this->assertSame('Cashmere wool', $order->fabric_name);
        $this->assertNull($order->user_id);
        $this->assertSame('received', $order->status);
        $this->assertEquals(50, $order->measurements['chest']);
        $this->assertSame('Wrist', $order->custom_measurements[0]['name']);
        // A women-only measurement is never asked for, so never stored.
        $this->assertArrayNotHasKey('underbust', $order->measurements);

        Mail::assertQueued(OriginalsOrderReceived::class, fn ($m) => $m->hasTo('ada@example.com'));
    }

    public function test_missing_measurements_are_rejected(): void
    {
        $measurements = $this->menMeasurements();
        unset($measurements['chest']);

        $this->postJson("/api/originals/outfits/{$this->outfit->slug}/orders", $this->order(['measurements' => $measurements]))
            ->assertStatus(422)
            ->assertJsonValidationErrors('measurements.chest');

        $this->assertSame(0, OriginalsOrder::count());
    }

    public function test_a_fabric_from_another_outfit_is_rejected(): void
    {
        $other = OriginalsOutfit::where('name', 'Floral Tuxedo')->firstOrFail()->fabrics()->first();

        $this->postJson("/api/originals/outfits/{$this->outfit->slug}/orders", $this->order(['fabric_id' => $other->id]))
            ->assertStatus(422)
            ->assertJsonValidationErrors('fabric_id');
    }

    public function test_order_with_uploaded_files_stores_them_privately(): void
    {
        $this->post("/api/originals/outfits/{$this->outfit->slug}/orders", $this->order([
            'measurement_method' => 'upload',
            'measurements' => null,
            'unit' => null,
            'files' => [UploadedFile::fake()->image('sheet.jpg'), UploadedFile::fake()->create('sizes.pdf', 100, 'application/pdf')],
        ]), ['Accept' => 'application/json'])->assertCreated();

        $order = OriginalsOrder::with('files')->firstOrFail();
        $this->assertSame('upload', $order->measurement_method);
        $this->assertNull($order->measurements);
        $this->assertCount(2, $order->files);
        Storage::disk(OriginalsOrderFile::DISK)->assertExists($order->files[0]->path);
    }

    public function test_upload_method_needs_text_or_a_file(): void
    {
        $this->postJson("/api/originals/outfits/{$this->outfit->slug}/orders", $this->order([
            'measurement_method' => 'upload',
            'measurements' => null,
        ]))->assertStatus(422)->assertJsonValidationErrors('pasted_measurements');
    }

    public function test_fitting_needs_a_date(): void
    {
        $this->postJson("/api/originals/outfits/{$this->outfit->slug}/orders", $this->order([
            'measurement_method' => 'fitting',
            'fitting_type' => 'video',
        ]))->assertStatus(422)->assertJsonValidationErrors('fitting_date');

        $this->postJson("/api/originals/outfits/{$this->outfit->slug}/orders", $this->order([
            'measurement_method' => 'fitting',
            'fitting_type' => 'video',
            'fitting_date' => now()->addWeek()->toDateString(),
        ]))->assertCreated();
    }

    public function test_signed_in_customer_is_linked_and_need_not_retype_details(): void
    {
        $user = User::factory()->create(['name' => 'Tunde', 'email' => 'tunde@example.com']);
        Sanctum::actingAs($user);

        $payload = $this->order();
        unset($payload['name'], $payload['email']);

        $this->postJson("/api/originals/outfits/{$this->outfit->slug}/orders", $payload)->assertCreated();

        $order = OriginalsOrder::firstOrFail();
        $this->assertSame($user->id, $order->user_id);
        $this->assertSame('tunde@example.com', $order->email);
    }

    public function test_editing_a_fabric_price_does_not_reprice_an_existing_order(): void
    {
        $this->postJson("/api/originals/outfits/{$this->outfit->slug}/orders", $this->order())->assertCreated();
        $this->outfit->fabrics()->first()->update(['price' => 999999]);

        $this->assertEquals(220000, OriginalsOrder::firstOrFail()->fabric_price);
    }

    public function test_admin_routes_require_an_admin(): void
    {
        $this->getJson('/api/admin/originals/orders')->assertUnauthorized();

        Sanctum::actingAs(User::factory()->create(['role' => User::ROLE_USER]));
        $this->getJson('/api/admin/originals/orders')->assertForbidden();
    }

    public function test_admin_can_list_open_and_move_an_order(): void
    {
        $ref = $this->post("/api/originals/outfits/{$this->outfit->slug}/orders", $this->order([
            'measurement_method' => 'upload',
            'measurements' => null,
            'unit' => null,
            'files' => [UploadedFile::fake()->image('sheet.jpg')],
        ]), ['Accept' => 'application/json'])->assertCreated()->json('data.reference');

        Sanctum::actingAs(User::factory()->create(['role' => User::ROLE_ADMIN]));

        $this->getJson('/api/admin/originals/orders?status=received')
            ->assertOk()
            ->assertJsonPath('data.0.reference', $ref)
            ->assertJsonPath('counts.received', 1);

        $fileUrl = $this->getJson("/api/admin/originals/orders/{$ref}")
            ->assertOk()
            ->assertJsonPath('data.customer.name', 'Ada Obi')
            ->json('data.files.0.url');
        $this->get($fileUrl)->assertOk();

        $this->patchJson("/api/admin/originals/orders/{$ref}", ['status' => 'awaiting_payment', 'admin_notes' => 'Quoted 220k'])
            ->assertOk()
            ->assertJsonPath('data.status', 'awaiting_payment');

        $this->patchJson("/api/admin/originals/orders/{$ref}", ['status' => 'teleported'])->assertStatus(422);
    }

    public function test_admin_can_create_and_edit_an_outfit_keeping_fabric_ids(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => User::ROLE_ADMIN]));
        $collection = OriginalsCollection::firstOrFail();

        $created = $this->postJson('/api/admin/originals/outfits', [
            'collection_id' => $collection->id,
            'name' => 'Velvet Agbada',
            'gender' => 'men',
            'images' => ['/storage/events/a.jpg', '/storage/events/b.jpg'],
            'fabrics' => [['name' => 'Velvet', 'price' => 300000], ['name' => 'Lace', 'price' => 150000]],
        ])->assertCreated()->json('data');

        $this->assertSame('velvet-agbada', $created['slug']);
        $velvetId = $created['fabrics'][0]['id'];

        $updated = $this->putJson("/api/admin/originals/outfits/{$created['slug']}", [
            'collection_id' => $collection->id,
            'name' => 'Velvet Agbada (renamed)',
            'gender' => 'men',
            'images' => ['/storage/events/b.jpg'],
            'fabrics' => [['id' => $velvetId, 'name' => 'Velvet', 'price' => 320000]],
        ])->assertOk()->json('data');

        // The slug is stable on rename, and the edited fabric kept its id.
        $this->assertSame('velvet-agbada', $updated['slug']);
        $this->assertSame($velvetId, $updated['fabrics'][0]['id']);
        $this->assertCount(1, $updated['fabrics']);
        $this->assertSame(['/storage/events/b.jpg'], $updated['images']);
    }

    public function test_an_outfit_with_orders_cannot_be_deleted(): void
    {
        $this->postJson("/api/originals/outfits/{$this->outfit->slug}/orders", $this->order())->assertCreated();
        Sanctum::actingAs(User::factory()->create(['role' => User::ROLE_ADMIN]));

        $this->deleteJson("/api/admin/originals/outfits/{$this->outfit->slug}")->assertStatus(422);
    }

    public function test_admin_can_set_a_youtube_guide_video_from_a_link(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => User::ROLE_ADMIN]));

        $this->postJson('/api/admin/originals/guide-video', ['type' => 'youtube', 'youtube' => 'https://youtu.be/dQw4w9WgXcQ'])
            ->assertOk()
            ->assertJsonPath('video.id', 'dQw4w9WgXcQ');

        $this->getJson('/api/originals/guide')->assertJsonPath('video.kind', 'youtube');

        $this->postJson('/api/admin/originals/guide-video', ['type' => 'youtube', 'youtube' => 'not a link'])->assertStatus(422);
    }

    public function test_admin_can_add_a_measurement_that_the_order_form_then_requires(): void
    {
        // The measurements a customer would have sent BEFORE the new field existed.
        $before = $this->order();

        Sanctum::actingAs(User::factory()->create(['role' => User::ROLE_ADMIN]));

        $this->postJson('/api/admin/originals/measurement-fields', [
            'label' => 'Wrist',
            'group' => 'Upper body',
            'applies_to' => ['men'],
        ])->assertCreated()->assertJsonPath('data.key', 'wrist');

        $this->postJson("/api/originals/outfits/{$this->outfit->slug}/orders", $before)
            ->assertStatus(422)
            ->assertJsonValidationErrors('measurements.wrist');
    }
}
