<?php

namespace Tests\Feature;

use App\Models\EssentialsProduct;
use App\Models\EssentialsVariant;
use App\Models\OriginalsOutfit;
use App\Models\User;
use Database\Seeders\EssentialsCatalogueSeeder;
use Database\Seeders\OriginalsCatalogueSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * The public shop catalogues are cached, and any change to what they show
 * must appear straight away — not after the cache runs out.
 */
class CatalogueCacheTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(EssentialsCatalogueSeeder::class);
        $this->seed(OriginalsCatalogueSeeder::class);
    }

    private function queriesFor(string $url): int
    {
        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->getJson($url)->assertOk();
        $count = count(DB::getQueryLog());
        DB::disableQueryLog();

        return $count;
    }

    public function test_a_repeat_catalogue_read_runs_no_queries(): void
    {
        foreach (['/api/essentials/catalogue', '/api/originals/catalogue'] as $url) {
            $this->assertGreaterThan(0, $this->queriesFor($url));
            $this->assertSame(0, $this->queriesFor($url), "{$url} was not cached");
        }
    }

    public function test_the_cached_catalogue_matches_a_fresh_one(): void
    {
        $fresh = $this->getJson('/api/essentials/catalogue')->json();
        $cached = $this->getJson('/api/essentials/catalogue')->json();

        $this->assertSame($fresh, $cached);
        $this->assertNotEmpty($cached['products']);
    }

    public function test_editing_a_product_shows_at_once(): void
    {
        $this->getJson('/api/essentials/catalogue');

        $product = EssentialsProduct::firstOrFail();
        $product->update(['name' => 'Renamed Kaftan']);

        $names = collect($this->getJson('/api/essentials/catalogue')->json('products'))->pluck('name');
        $this->assertContains('Renamed Kaftan', $names);
    }

    public function test_unpublishing_an_outfit_hides_it_at_once(): void
    {
        $this->getJson('/api/originals/catalogue');

        $outfit = OriginalsOutfit::firstOrFail();
        $outfit->update(['is_published' => false]);

        $ids = collect($this->getJson('/api/originals/catalogue')->json('outfits'))->pluck('id');
        $this->assertNotContains($outfit->id, $ids);
    }

    public function test_stock_taken_by_an_order_shows_at_once(): void
    {
        $this->getJson('/api/essentials/catalogue');

        $variant = EssentialsVariant::where('stock', '>', 0)->firstOrFail();
        $variant->decrement('stock', $variant->stock);

        $product = collect($this->getJson('/api/essentials/catalogue')->json('products'))
            ->firstWhere('id', $variant->essentials_product_id);
        $shelf = collect($product['variants'])->firstWhere('id', $variant->id);

        $this->assertSame(0, $shelf['stock']);
    }

    public function test_reordering_products_shows_at_once(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => User::ROLE_ADMIN]));
        $this->getJson('/api/essentials/catalogue');

        $ids = EssentialsProduct::orderBy('position')->orderBy('id')->pluck('id')->reverse()->values()->all();
        $this->putJson('/api/admin/essentials/products/reorder', ['ids' => $ids])->assertOk();

        $first = $this->getJson('/api/essentials/catalogue')->json('products.0.id');
        $this->assertSame($ids[0], $first);
    }
}
