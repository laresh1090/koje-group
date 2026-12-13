<?php

namespace Tests\Feature;

use App\Models\EssentialsCategory;
use App\Models\EssentialsDeliveryZone;
use App\Models\EssentialsProduct;
use App\Models\OriginalsCollection;
use App\Models\OriginalsOutfit;
use Database\Seeders\EssentialsCatalogueSeeder;
use Database\Seeders\OriginalsCatalogueSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * The shop seeders fill a catalogue, add new items to one that already has
 * data, and never duplicate or overwrite what is there.
 */
class CatalogueSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_essentials_seeds_products_with_stock_and_images(): void
    {
        $this->seed(EssentialsCatalogueSeeder::class);

        $this->assertSame(24, EssentialsProduct::count());
        $this->assertSame(4, EssentialsDeliveryZone::count());

        foreach (EssentialsProduct::with(['images', 'variants', 'colors'])->get() as $product) {
            $this->assertNotEmpty($product->images, "{$product->slug} has no image");
            $this->assertCount(1, $product->colors);
            $this->assertCount(count(EssentialsProduct::SIZES), $product->variants);
            $this->assertTrue($product->isVisible(), "{$product->slug} is hidden");
        }
    }

    public function test_seeding_essentials_twice_adds_nothing(): void
    {
        $this->seed(EssentialsCatalogueSeeder::class);
        $this->seed(EssentialsCatalogueSeeder::class);

        $this->assertSame(24, EssentialsProduct::count());
        $this->assertSame(7, EssentialsCategory::count());
        $this->assertSame(4, EssentialsDeliveryZone::count());
    }

    public function test_essentials_adds_missing_products_and_keeps_admin_edits(): void
    {
        $this->seed(EssentialsCatalogueSeeder::class);

        $edited = EssentialsProduct::where('slug', 'navy-panel-kaftan')->firstOrFail();
        $edited->update(['name' => 'Renamed by admin', 'price' => 1]);
        EssentialsProduct::where('slug', 'olive-velvet-blazer')->firstOrFail()->delete();

        $this->seed(EssentialsCatalogueSeeder::class);

        $this->assertSame('Renamed by admin', $edited->fresh()->name);
        $this->assertEquals(1, $edited->fresh()->price);
        $this->assertTrue(EssentialsProduct::where('slug', 'olive-velvet-blazer')->exists());
        $this->assertSame(24, EssentialsProduct::count());
    }

    public function test_originals_seeds_outfits_with_fabrics_and_images(): void
    {
        $this->seed(OriginalsCatalogueSeeder::class);

        $this->assertSame(3, OriginalsCollection::count());
        $this->assertSame(25, OriginalsOutfit::count());

        foreach (OriginalsOutfit::with(['images', 'fabrics'])->get() as $outfit) {
            $this->assertNotEmpty($outfit->images, "{$outfit->name} has no image");
            $this->assertNotEmpty($outfit->fabrics, "{$outfit->name} has no fabric");
        }
    }

    public function test_seeding_originals_twice_adds_nothing(): void
    {
        $this->seed(OriginalsCatalogueSeeder::class);
        $this->seed(OriginalsCatalogueSeeder::class);

        $this->assertSame(3, OriginalsCollection::count());
        $this->assertSame(25, OriginalsOutfit::count());
    }

    public function test_every_seeded_image_exists_in_the_frontend(): void
    {
        $this->seed(EssentialsCatalogueSeeder::class);
        $this->seed(OriginalsCatalogueSeeder::class);

        $public = base_path('../frontend/public');
        if (! is_dir($public)) {
            $this->markTestSkipped('Frontend not checked out next to the backend.');
        }

        $paths = EssentialsProduct::with('images')->get()->flatMap->images->pluck('path')
            ->merge(OriginalsOutfit::with('images')->get()->flatMap->images->pluck('path'))
            ->merge(OriginalsCollection::pluck('cover_image'))
            ->unique();

        foreach ($paths as $path) {
            $this->assertFileExists($public.rawurldecode($path));
        }
    }
}
