<?php

namespace Tests\Feature;

use App\Models\EssentialsCategory;
use App\Models\EssentialsDeliveryZone;
use App\Models\EssentialsProduct;
use App\Models\User;
use Database\Seeders\EssentialsCatalogueSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Koje Essentials phase 1: the public catalogue and the admin catalogue screens.
 */
class EssentialsCatalogueTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(EssentialsCatalogueSeeder::class);
    }

    protected function admin(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => User::ROLE_ADMIN]));
    }

    protected function productPayload(array $extra = []): array
    {
        return [
            'category_id' => EssentialsCategory::where(['gender' => 'women', 'name' => 'Dresses'])->value('id'),
            'name' => 'Green Adire Dress',
            'summary' => 'A test dress.',
            'details' => ['Cotton', ''],
            'price' => 30000,
            'images' => ['/storage/uploads/a.jpg', '/storage/uploads/b.jpg'],
            'colors' => [['name' => 'Green', 'hex' => '#2f6b3a'], ['name' => 'Blue', 'hex' => '#223388']],
            'variants' => [
                ['color' => 'Green', 'size' => 'M', 'stock' => 4, 'sku' => 'GAD-G-M'],
                ['color' => 'Blue', 'size' => 'M', 'stock' => 2],
            ],
            ...$extra,
        ];
    }

    public function test_seeder_fills_the_catalogue_once(): void
    {
        $this->assertSame(24, EssentialsProduct::count());
        $this->seed(EssentialsCatalogueSeeder::class);
        $this->assertSame(24, EssentialsProduct::count());
    }

    public function test_catalogue_lists_visible_products_zones_and_pickups(): void
    {
        $res = $this->getJson('/api/essentials/catalogue')->assertOk();

        $res->assertJsonCount(24, 'products')
            ->assertJsonCount(4, 'delivery_zones')
            ->assertJsonCount(2, 'pickup_points')
            ->assertJsonCount(7, 'categories');

        $navy = collect($res->json('products'))->firstWhere('slug', 'navy-panel-kaftan');
        $this->assertSame('Kaftans', $navy['category']);
        $this->assertEquals(38000, $navy['price']);
        $this->assertSame(['/images/i/1.jpg', '/images/i/2.jpg'], $navy['images']);
        $this->assertSame(['XS', 'S', 'M', 'L', 'XL', 'XXL'], array_column($navy['sizes'], 'label'));
        $this->assertSame(6, collect($navy['sizes'])->firstWhere('label', 'M')['stock']);
        $this->assertArrayNotHasKey('is_published', $navy);
        $this->assertArrayNotHasKey('sku', $navy['variants'][0]);
    }

    public function test_public_stock_is_capped(): void
    {
        EssentialsProduct::where('slug', 'navy-panel-kaftan')->first()->variants()->where('size', 'M')->update(['stock' => 250]);

        $m = collect($this->getJson('/api/essentials/products/navy-panel-kaftan')->json('data.sizes'))->firstWhere('label', 'M');
        $this->assertSame(10, $m['stock']);
    }

    public function test_hidden_products_and_switched_off_zones_are_not_public(): void
    {
        EssentialsProduct::where('slug', 'navy-panel-kaftan')->update(['is_published' => false]);
        EssentialsCategory::where(['gender' => 'women', 'name' => 'Dresses'])->update(['is_active' => false]);
        EssentialsDeliveryZone::first()->update(['is_active' => false]);

        $res = $this->getJson('/api/essentials/catalogue')->assertOk();
        $slugs = collect($res->json('products'))->pluck('slug');

        $this->assertNotContains('navy-panel-kaftan', $slugs);
        $this->assertNotContains('indigo-halter-maxi', $slugs);   // in the switched-off category
        $res->assertJsonCount(3, 'delivery_zones');

        $this->getJson('/api/essentials/products/navy-panel-kaftan')->assertNotFound();
        $this->getJson('/api/essentials/products/indigo-halter-maxi')->assertNotFound();
        $this->getJson('/api/essentials/products/no-such-thing')->assertNotFound();
    }

    public function test_non_admins_cannot_use_the_admin_catalogue(): void
    {
        $routes = [
            ['get', '/api/admin/essentials/products'],
            ['post', '/api/admin/essentials/products'],
            ['put', '/api/admin/essentials/products/navy-panel-kaftan'],
            ['delete', '/api/admin/essentials/products/navy-panel-kaftan'],
            ['get', '/api/admin/essentials/categories'],
            ['post', '/api/admin/essentials/delivery-zones'],
            ['delete', '/api/admin/essentials/pickup-points/1'],
        ];

        foreach ($routes as [$method, $url]) {
            $this->json($method, $url)->assertUnauthorized();
        }

        Sanctum::actingAs(User::factory()->create(['role' => User::ROLE_USER]));
        foreach ($routes as [$method, $url]) {
            $this->json($method, $url)->assertForbidden();
        }
    }

    public function test_admin_creates_a_product_with_photos_colours_and_stock(): void
    {
        $this->admin();

        $res = $this->postJson('/api/admin/essentials/products', $this->productPayload())->assertCreated();

        $res->assertJsonPath('data.slug', 'green-adire-dress')
            ->assertJsonPath('data.gender', 'women')       // follows the category
            ->assertJsonPath('data.details', ['Cotton'])   // blanks dropped
            ->assertJsonPath('data.images', ['/storage/uploads/a.jpg', '/storage/uploads/b.jpg'])
            ->assertJsonCount(2, 'data.colors')
            ->assertJsonCount(2, 'data.variants');

        $m = collect($res->json('data.sizes'))->firstWhere('label', 'M');
        $this->assertSame(6, $m['stock']);   // 4 green + 2 blue

        $this->getJson('/api/essentials/products/green-adire-dress')->assertOk();
    }

    public function test_editing_stock_keeps_variant_ids(): void
    {
        $this->admin();
        $created = $this->postJson('/api/admin/essentials/products', $this->productPayload())->json('data');
        $greenM = collect($created['variants'])->firstWhere('color', 'Green')['id'];

        $payload = $this->productPayload([
            'colors' => [['id' => $created['colors'][0]['id'], 'name' => 'Green', 'hex' => '#2f6b3a']],
            'variants' => [
                ['color' => 'Green', 'size' => 'M', 'stock' => 9, 'sku' => 'GAD-G-M'],
                ['color' => 'Green', 'size' => 'L', 'stock' => 1],
            ],
        ]);

        $res = $this->putJson('/api/admin/essentials/products/green-adire-dress', $payload)->assertOk();

        $variants = collect($res->json('data.variants'));
        $this->assertCount(2, $variants);
        $this->assertSame($greenM, $variants->firstWhere('size', 'M')['id']);
        $this->assertSame(9, $variants->firstWhere('size', 'M')['stock']);
        $res->assertJsonCount(1, 'data.colors');
    }

    public function test_product_validation(): void
    {
        $this->admin();

        $this->postJson('/api/admin/essentials/products', $this->productPayload(['compare_at_price' => 20000]))
            ->assertUnprocessable()->assertJsonValidationErrors('compare_at_price');

        $this->postJson('/api/admin/essentials/products', $this->productPayload(['variants' => []]))
            ->assertUnprocessable()->assertJsonValidationErrors('variants');

        $this->postJson('/api/admin/essentials/products', $this->productPayload(['variants' => [
            ['color' => 'Purple', 'size' => 'M', 'stock' => 1],
        ]]))->assertUnprocessable()->assertJsonValidationErrors('variants.0.color');

        $this->postJson('/api/admin/essentials/products', $this->productPayload(['variants' => [
            ['color' => 'Green', 'size' => 'M', 'stock' => 1],
            ['color' => 'green', 'size' => 'M', 'stock' => 2],
        ]]))->assertUnprocessable()->assertJsonValidationErrors('variants.1.size');
    }

    public function test_a_product_without_colours_has_size_only_stock(): void
    {
        $this->admin();

        $res = $this->postJson('/api/admin/essentials/products', $this->productPayload([
            'colors' => [],
            'variants' => [['size' => 'S', 'stock' => 3], ['size' => 'M', 'stock' => 0]],
        ]))->assertCreated();

        $res->assertJsonCount(0, 'data.colors');
        $this->assertNull($res->json('data.variants.0.color_id'));
    }

    public function test_admin_list_filters_by_stock(): void
    {
        $this->admin();
        EssentialsProduct::where('slug', 'sand-sheer-kaftan')->first()->variants()->update(['stock' => 0]);

        $out = collect($this->getJson('/api/admin/essentials/products?stock=out')->json('data'))->pluck('slug');
        $this->assertSame(['sand-sheer-kaftan'], $out->all());

        $this->getJson('/api/admin/essentials/products?gender=men')->assertJsonCount(18, 'data');
        $this->getJson('/api/admin/essentials/products?search=kaftan')->assertOk();
    }

    public function test_publish_toggle_and_delete(): void
    {
        $this->admin();

        $this->patchJson('/api/admin/essentials/products/navy-panel-kaftan/publish', ['is_published' => false])
            ->assertOk()->assertJsonPath('data.is_published', false);
        $this->getJson('/api/essentials/products/navy-panel-kaftan')->assertNotFound();

        $this->deleteJson('/api/admin/essentials/products/navy-panel-kaftan')->assertOk();
        $this->assertDatabaseMissing('essentials_products', ['slug' => 'navy-panel-kaftan']);
    }

    public function test_categories_cannot_be_deleted_while_they_have_products(): void
    {
        $this->admin();
        $kaftans = EssentialsCategory::where(['gender' => 'men', 'name' => 'Kaftans'])->first();

        $this->deleteJson("/api/admin/essentials/categories/{$kaftans->id}")->assertUnprocessable();

        $this->postJson('/api/admin/essentials/categories', ['gender' => 'men', 'name' => 'Kaftans'])
            ->assertUnprocessable()->assertJsonValidationErrors('name');

        $new = $this->postJson('/api/admin/essentials/categories', ['gender' => 'women', 'name' => 'Shirts'])
            ->assertCreated()->json('data');
        $this->assertSame('women-shirts', $new['slug']);

        $this->deleteJson("/api/admin/essentials/categories/{$new['id']}")->assertOk();
    }

    public function test_admin_manages_delivery_zones_and_pickup_points(): void
    {
        $this->admin();

        $zone = $this->postJson('/api/admin/essentials/delivery-zones', [
            'name' => 'Abuja', 'areas' => 'FCT', 'fee' => 7000, 'eta' => '2–3 working days',
        ])->assertCreated()->json('data');

        $this->putJson("/api/admin/essentials/delivery-zones/{$zone['id']}", [
            'name' => 'Abuja', 'fee' => 7500, 'is_active' => false,
        ])->assertOk()->assertJsonPath('data.fee', 7500);

        $this->getJson('/api/essentials/catalogue')->assertJsonCount(4, 'delivery_zones');

        $this->postJson('/api/admin/essentials/pickup-points', ['name' => 'Yaba', 'fee' => 0])
            ->assertUnprocessable()->assertJsonValidationErrors('address');

        $ids = collect($this->getJson('/api/admin/essentials/pickup-points')->json('data'))->pluck('id')->reverse()->values()->all();
        $this->putJson('/api/admin/essentials/pickup-points/reorder', ['ids' => $ids])->assertOk();
        $this->assertSame($ids[0], collect($this->getJson('/api/essentials/catalogue')->json('pickup_points'))->first()['id']);

        $this->deleteJson("/api/admin/essentials/delivery-zones/{$zone['id']}")->assertOk();
        $this->getJson('/api/admin/essentials/shipping-things')->assertNotFound();
    }
}
