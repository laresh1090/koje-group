<?php

namespace Tests\Feature;

use App\Mail\OriginalsBulkRequestReceived;
use App\Models\OriginalsBulkRequest;
use App\Models\OriginalsBulkRequestFile;
use App\Models\OriginalsCollection;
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
 * Uniform / bulk production requests, and the admin reorder endpoints.
 */
class OriginalsBulkRequestTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        Storage::fake(OriginalsBulkRequestFile::DISK);
    }

    protected function payload(array $extra = []): array
    {
        return [
            'organisation' => 'Bright Stars School',
            'org_type' => 'school',
            'contact_name' => 'Mrs Bello',
            'email' => 'bello@example.com',
            'phone' => '+2348012345678',
            'items' => ['Shirts', 'Trousers'],
            'quantity' => 120,
            'sizing_method' => 'breakdown',
            'size_breakdown' => [
                ['size' => 'S', 'quantity' => 40],
                ['size' => 'M', 'quantity' => 80],
            ],
            ...$extra,
        ];
    }

    protected function admin(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => User::ROLE_ADMIN]));
    }

    public function test_options_list_the_form_choices(): void
    {
        $this->getJson('/api/originals/bulk-options')
            ->assertOk()
            ->assertJsonPath('org_types.school', 'School')
            ->assertJsonPath('min_quantity', 10);
    }

    public function test_each_page_offers_its_own_choices(): void
    {
        $this->getJson('/api/originals/bulk-options?kind=production')
            ->assertOk()
            ->assertJsonPath('kind', 'production')
            ->assertJsonPath('org_types.brand', 'Fashion brand or designer')
            ->assertJsonMissingPath('org_types.school');

        $this->getJson('/api/originals/bulk-options')
            ->assertJsonPath('kind', 'uniforms')
            ->assertJsonMissingPath('org_types.brand');
    }

    public function test_a_brand_can_request_bulk_production(): void
    {
        $this->postJson('/api/originals/bulk-requests', $this->payload([
            'kind' => 'production',
            'organisation' => 'Adire House',
            'org_type' => 'brand',
            'items' => ['Our own designs'],
        ]))->assertCreated();

        $this->assertSame('production', OriginalsBulkRequest::firstOrFail()->kind);

        // A uniform request cannot use the production-only choices.
        $this->postJson('/api/originals/bulk-requests', $this->payload([
            'org_type' => 'brand',
            'items' => ['Our own designs'],
        ]))->assertUnprocessable()->assertJsonValidationErrors(['org_type', 'items.0']);

        $this->admin();
        $this->getJson('/api/admin/originals/bulk-requests?kind=uniforms')->assertJsonCount(0, 'data');
        $this->getJson('/api/admin/originals/bulk-requests?kind=production')
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.kind_label', 'Bulk order');
    }

    public function test_guest_can_send_a_request_and_is_emailed(): void
    {
        $res = $this->postJson('/api/originals/bulk-requests', $this->payload())->assertCreated();

        $bulk = OriginalsBulkRequest::firstOrFail();
        $this->assertSame($res->json('data.reference'), $bulk->reference);
        $this->assertStringStartsWith('KB-', $bulk->reference);
        $this->assertSame('new', $bulk->status);
        $this->assertCount(2, $bulk->size_breakdown);

        Mail::assertQueued(OriginalsBulkRequestReceived::class, fn ($m) => $m->hasTo('bello@example.com'));
    }

    public function test_request_is_validated(): void
    {
        $this->postJson('/api/originals/bulk-requests', $this->payload([
            'quantity' => 3,
            'items' => ['Spacesuits'],
            'org_type' => 'pirates',
            'size_breakdown' => [],
        ]))->assertUnprocessable()
            ->assertJsonValidationErrors(['quantity', 'items.0', 'org_type', 'size_breakdown']);
    }

    public function test_sheet_sizing_needs_a_file_and_stores_it_privately(): void
    {
        $this->postJson('/api/originals/bulk-requests', $this->payload([
            'sizing_method' => 'sheet',
            'size_breakdown' => null,
        ]))->assertUnprocessable()->assertJsonValidationErrors('sheet');

        $this->post('/api/originals/bulk-requests', $this->payload([
            'sizing_method' => 'sheet',
            'size_breakdown' => null,
            'sheet' => [UploadedFile::fake()->create('staff.csv', 4, 'text/csv')],
            'logo' => [UploadedFile::fake()->image('logo.png')],
        ]), ['Accept' => 'application/json'])->assertCreated();

        $bulk = OriginalsBulkRequest::with('files')->firstOrFail();
        $this->assertNull($bulk->size_breakdown);
        $this->assertEqualsCanonicalizing(['sheet', 'logo'], $bulk->files->pluck('kind')->all());
        Storage::disk(OriginalsBulkRequestFile::DISK)->assertExists($bulk->files->first()->path);
    }

    public function test_admin_can_list_open_quote_and_delete(): void
    {
        $this->post('/api/originals/bulk-requests', $this->payload([
            'references' => [UploadedFile::fake()->image('look.jpg')],
        ]), ['Accept' => 'application/json'])->assertCreated();
        $bulk = OriginalsBulkRequest::with('files')->firstOrFail();

        $this->getJson('/api/admin/originals/bulk-requests')->assertUnauthorized();

        $this->admin();

        $this->getJson('/api/admin/originals/bulk-requests?status=new')
            ->assertOk()
            ->assertJsonPath('data.0.reference', $bulk->reference)
            ->assertJsonPath('counts.new', 1);

        $res = $this->getJson("/api/admin/originals/bulk-requests/{$bulk->reference}")
            ->assertOk()
            ->assertJsonPath('data.org_type_label', 'School');
        $this->get($res->json('data.files.0.url'))->assertOk();

        $this->patchJson("/api/admin/originals/bulk-requests/{$bulk->reference}", [
            'status' => 'quoted',
            'quoted_amount' => 1500000,
            'admin_notes' => 'Sent quote by email',
        ])->assertOk()
            ->assertJsonPath('data.status_label', 'Quote sent')
            ->assertJsonPath('data.quoted_amount', 1500000);

        $path = $bulk->files->first()->path;
        $this->deleteJson("/api/admin/originals/bulk-requests/{$bulk->reference}")->assertOk();
        $this->assertDatabaseCount('originals_bulk_requests', 0);
        Storage::disk(OriginalsBulkRequestFile::DISK)->assertMissing($path);
    }

    public function test_admin_can_reorder_outfits_and_collections(): void
    {
        $this->seed(OriginalsCatalogueSeeder::class);
        $this->admin();

        $collections = OriginalsCollection::orderBy('position')->pluck('id')->reverse()->values()->all();
        $this->putJson('/api/admin/originals/collections/reorder', ['ids' => $collections])->assertOk();
        $this->assertSame($collections, OriginalsCollection::orderBy('position')->pluck('id')->all());

        $outfits = OriginalsOutfit::orderBy('position')->pluck('id')->reverse()->values()->all();
        $this->putJson('/api/admin/originals/outfits/reorder', ['ids' => $outfits])->assertOk();
        $this->assertSame($outfits, OriginalsOutfit::orderBy('position')->orderBy('id')->pluck('id')->all());
    }
}
