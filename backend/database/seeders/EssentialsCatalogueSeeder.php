<?php

namespace Database\Seeders;

use App\Models\EssentialsCategory;
use App\Models\EssentialsDeliveryZone;
use App\Models\EssentialsPickupPoint;
use App\Models\EssentialsProduct;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * The starting Koje Essentials catalogue: the sample products, delivery zones
 * and pickup points the UI was designed with (frontend/data/essentials.ts), so
 * the shop looks the same on day one. Admin edits everything from here on.
 *
 * Safe to re-run: it only ADDS what is missing — a product whose slug is not
 * there yet, a category it needs — and never changes rows that exist, so
 * admin edits survive. Delivery zones and pickup points are only seeded into
 * an empty table. Note a seeded product the admin deleted comes back on a
 * re-run; unpublish it instead to keep it hidden.
 *
 *   php artisan db:seed --class=EssentialsCatalogueSeeder
 */
class EssentialsCatalogueSeeder extends Seeder
{
    private const IMG = '/images/i/';

    public function run(): void
    {
        $added = 0;

        DB::transaction(function () use (&$added) {
            $categories = [];
            foreach ([
                'men' => ['Kaftans', 'Shirts', 'Two-Piece Sets', 'Blazers'],
                'women' => ['Dresses', 'Kaftans', 'Two-Piece Sets'],
            ] as $gender => $names) {
                foreach ($names as $i => $name) {
                    $categories["$gender|$name"] = EssentialsCategory::firstOrCreate(
                        ['gender' => $gender, 'name' => $name],
                        ['position' => $i],
                    );
                }
            }

            // New products go after whatever the shop already shows.
            $position = (int) EssentialsProduct::max('position') + 1;

            foreach ($this->products() as $p) {
                if (EssentialsProduct::where('slug', $p['slug'])->exists()) {
                    continue;
                }

                $product = EssentialsProduct::create([
                    'essentials_category_id' => $categories["{$p['gender']}|{$p['category']}"]->id,
                    'slug' => $p['slug'],
                    'name' => $p['name'],
                    'gender' => $p['gender'],
                    'summary' => $p['summary'],
                    'details' => $p['details'],
                    'price' => $p['price'],
                    'compare_at_price' => $p['compare_at'] ?? null,
                    'is_new' => $p['new'] ?? false,
                    'is_best_seller' => $p['best'] ?? false,
                    'position' => $position++,
                ]);
                $added++;

                foreach ($p['images'] as $j => $path) {
                    $product->images()->create(['path' => str_starts_with($path, '/') ? $path : self::IMG.$path, 'position' => $j]);
                }

                $color = $product->colors()->create(['name' => $p['color'][0], 'hex' => $p['color'][1]]);

                foreach (EssentialsProduct::SIZES as $size) {
                    $product->variants()->create([
                        'essentials_color_id' => $color->id,
                        'size' => $size,
                        'stock' => $p['stock'][$size] ?? 0,
                    ]);
                }
            }

            if (EssentialsDeliveryZone::exists()) {
                return;
            }

            foreach ([
                ['Lagos Mainland', 'Ikeja, Surulere, Yaba, Alimosho and nearby', 3500, '1–2 working days'],
                ['Lagos Island & Lekki', 'VI, Ikoyi, Lekki, Ajah', 5000, '1–2 working days'],
                ['South West', 'Ogun, Oyo, Osun, Ondo, Ekiti', 6500, '2–4 working days'],
                ['Rest of Nigeria', 'All other states', 9000, '3–6 working days'],
            ] as $i => [$name, $areas, $fee, $eta]) {
                EssentialsDeliveryZone::create(compact('name', 'areas', 'fee', 'eta') + ['position' => $i]);
            }

            if (EssentialsPickupPoint::exists()) {
                return;
            }

            foreach ([
                ['Koje Studio, Akowonjo', '2, Oluwakemi street, Akowonjo, Lagos', 'Mon–Sat, 10am–6pm'],
                ['Ikeja Pickup Point (sample)', 'Sample address, Ikeja, Lagos', 'Mon–Fri, 9am–5pm'],
            ] as $i => [$name, $address, $hours]) {
                EssentialsPickupPoint::create(compact('name', 'address', 'hours') + ['fee' => 0, 'position' => $i]);
            }
        });

        $this->command?->info("Koje Essentials: {$added} product(s) added.");
    }

    /** @return list<array<string, mixed>> */
    private function products(): array
    {
        return [
            // ---------------- men ----------------
            ['slug' => 'navy-panel-kaftan', 'name' => 'Navy Panel Kaftan', 'gender' => 'men', 'category' => 'Kaftans', 'price' => 38000,
                'images' => ['1.jpg', '2.jpg'], 'color' => ['Navy', '#1f2a44'], 'stock' => ['S' => 3, 'M' => 6, 'L' => 5, 'XL' => 2], 'new' => true, 'best' => true,
                'summary' => 'A clean navy kaftan with a tonal diagonal panel. Smart enough for events, easy enough for Fridays.',
                'details' => ['Long sleeves, round neck', 'Matching straight-leg trousers', 'Soft cotton blend', 'Machine wash cold']],
            ['slug' => 'teal-belted-shirt-set', 'name' => 'Teal Belted Shirt & Shorts', 'gender' => 'men', 'category' => 'Two-Piece Sets', 'price' => 32000, 'compare_at' => 40000,
                'images' => ['10.jpg', '9.jpg'], 'color' => ['Teal', '#2c7a8c'], 'stock' => ['M' => 4, 'L' => 4, 'XL' => 1],
                'summary' => 'A relaxed two-piece in deep teal with a tie belt. Made for warm days and weekend plans.',
                'details' => ['Long-sleeve shirt with chest pockets', 'Tailored shorts', 'Removable fabric belt', 'Breathable cotton']],
            ['slug' => 'wine-embroidered-buba', 'name' => 'Wine Embroidered Buba Set', 'gender' => 'men', 'category' => 'Two-Piece Sets', 'price' => 45000,
                'images' => ['3.jpg', '8.jpg', '11.jpg'], 'color' => ['Wine', '#5a2232'], 'stock' => ['S' => 2, 'M' => 5, 'L' => 3, 'XL' => 3, 'XXL' => 1], 'best' => true,
                'summary' => 'A wide, easy buba with hand-finished embroidery at the neck. Comes with matching trousers.',
                'details' => ['Short wide sleeves', 'Embroidered neckline', 'Matching trousers', 'Dry clean recommended']],
            ['slug' => 'blue-check-panel-set', 'name' => 'Blue Check Panel Set', 'gender' => 'men', 'category' => 'Two-Piece Sets', 'price' => 42000,
                'images' => ['12.jpg', '13.jpg', '14.jpg'], 'color' => ['Blue Check', '#5b7fc7'], 'stock' => ['M' => 3, 'L' => 2, 'XL' => 2], 'new' => true,
                'summary' => 'Two checks, one bold look. A colour-blocked top with matching trousers.',
                'details' => ['Long sleeves', 'Colour-block front panel', 'Matching trousers', 'Cotton check']],
            ['slug' => 'blush-trim-kaftan', 'name' => 'Blush Trim Kaftan', 'gender' => 'men', 'category' => 'Kaftans', 'price' => 40000,
                'images' => ['23.jpg', '22.jpg', '24.jpg'], 'color' => ['Blush', '#e3b8b0'], 'stock' => ['S' => 1, 'M' => 4, 'L' => 4, 'XL' => 2, 'XXL' => 2],
                'summary' => 'Soft blush kaftan with a printed trim running from collar to hem.',
                'details' => ['Long sleeves, side slits', 'Printed contrast trim', 'Matching trousers', 'Cotton blend']],
            ['slug' => 'sunburst-print-shirt', 'name' => 'Sunburst Print Shirt', 'gender' => 'men', 'category' => 'Shirts', 'price' => 22000,
                'images' => ['30.jpg'], 'color' => ['Multi', '#d9a441'], 'stock' => ['M' => 5, 'L' => 6, 'XL' => 3], 'new' => true,
                'summary' => 'A statement print shirt with a sunburst motif. Wear it tucked or loose.',
                'details' => ['Long sleeves', 'Wrap-style front', '100% cotton print', 'Machine wash cold']],
            ['slug' => 'ankara-contrast-shirt', 'name' => 'Ankara Contrast Shirt', 'gender' => 'men', 'category' => 'Shirts', 'price' => 24000, 'compare_at' => 28000,
                'images' => ['28.jpg', '29.jpg'], 'color' => ['Red & Gold', '#b8322a'], 'stock' => ['S' => 2, 'M' => 0, 'L' => 3, 'XL' => 1], 'best' => true,
                'summary' => 'Bright ankara front with plain black sleeves. Easy to pair with jeans or trousers.',
                'details' => ['Long black sleeves', 'Ankara front panel', 'Curved hem', 'Cotton']],
            ['slug' => 'olive-patchwork-kaftan', 'name' => 'Olive Patchwork Kaftan', 'gender' => 'men', 'category' => 'Kaftans', 'price' => 43000,
                'images' => ['18.jpg', '20.jpg'], 'color' => ['Olive', '#56603f'], 'stock' => ['M' => 2, 'L' => 3, 'XL' => 2],
                'summary' => 'Olive kaftan with a woven patchwork yoke and pockets. A quiet standout.',
                'details' => ['Long sleeves', 'Patchwork chest and pockets', 'Matching trousers', 'Cotton blend']],

            // ---------------- women ----------------
            ['slug' => 'cream-wrap-kimono-set', 'name' => 'Cream Wrap Kimono Set', 'gender' => 'women', 'category' => 'Two-Piece Sets', 'price' => 52000,
                'images' => ['/images/two.jpg', 'k010.jpg', 'k009.jpg'], 'color' => ['Cream', '#efe6d4'], 'stock' => ['XS' => 1, 'S' => 3, 'M' => 4, 'L' => 2], 'new' => true, 'best' => true,
                'summary' => 'A flowing cream wrap with a bold woven belt and trims. Dress it up or down.',
                'details' => ['Wide sleeves with print cuffs', 'Woven waist belt', 'Matching wide trousers', 'Light crepe']],
            ['slug' => 'indigo-halter-maxi', 'name' => 'Indigo Halter Maxi Dress', 'gender' => 'women', 'category' => 'Dresses', 'price' => 36000,
                'images' => ['010.jpg', '012.jpg'], 'color' => ['Indigo', '#2e3f9e'], 'stock' => ['S' => 2, 'M' => 3, 'L' => 3, 'XL' => 1],
                'summary' => 'An adire-inspired indigo maxi with a halter neck and a relaxed fall.',
                'details' => ['Halter neckline', 'Floor-length', 'Matching head wrap', 'Cotton print']],
            ['slug' => 'sand-sheer-kaftan', 'name' => 'Sand Sheer Kaftan', 'gender' => 'women', 'category' => 'Kaftans', 'price' => 48000, 'compare_at' => 55000,
                'images' => ['37.jpg', '38.jpg'], 'color' => ['Sand', '#c79a64'], 'stock' => ['S' => 2, 'M' => 2, 'L' => 1], 'best' => true,
                'summary' => 'A soft sand kaftan with a sheer overlay and a neck scarf. Effortless evening wear.',
                'details' => ['Sheer overlay', 'Attached neck scarf', 'Slip lining', 'Hand wash']],
            ['slug' => 'camel-maxi-kaftan', 'name' => 'Camel Maxi Kaftan', 'gender' => 'women', 'category' => 'Kaftans', 'price' => 39000,
                'images' => ['k008.jpg'], 'color' => ['Camel', '#b88a5a'], 'stock' => ['S' => 3, 'M' => 4, 'L' => 4, 'XL' => 2], 'new' => true,
                'summary' => 'A floor-length camel kaftan with a matching hood scarf. Light, modest and easy.',
                'details' => ['Long loose sleeves', 'Matching hood scarf', 'Floor-length', 'Light chiffon']],
            ['slug' => 'earth-print-kaftan-dress', 'name' => 'Earth Print Kaftan Dress', 'gender' => 'women', 'category' => 'Dresses', 'price' => 41000,
                'images' => ['k013.jpg'], 'color' => ['Earth', '#8a6a43'], 'stock' => ['M' => 2, 'L' => 3, 'XL' => 3, 'XXL' => 1],
                'summary' => 'A relaxed print kaftan dress in warm earth tones, with a matching head wrap.',
                'details' => ['Wide sleeves', 'Bold geometric print', 'Matching head wrap', 'Cotton']],
            ['slug' => 'organza-top-print-pants', 'name' => 'Organza Top & Print Trousers', 'gender' => 'women', 'category' => 'Two-Piece Sets', 'price' => 34000,
                'images' => ['39.jpg'], 'color' => ['Purple Print', '#6b3fa0'], 'stock' => ['XS' => 2, 'S' => 3, 'M' => 2],
                'summary' => 'A sheer organza top over bold purple print trousers. Fun, light and made to be seen.',
                'details' => ['Sheer puff-sleeve top', 'High-waist print trousers', 'Side zip', 'Hand wash']],

            // ---------------- added December 2026 ----------------
            ['slug' => 'grey-check-blazer', 'name' => 'Grey Check Blazer', 'gender' => 'men', 'category' => 'Blazers', 'price' => 55000,
                'images' => ['017.jpg', '014.jpg'], 'color' => ['Grey Check', '#8d9096'], 'stock' => ['S' => 2, 'M' => 4, 'L' => 4, 'XL' => 2], 'new' => true,
                'summary' => 'A soft-shouldered grey check blazer. Wear it over a black tee, or with the matching trousers as a suit.',
                'details' => ['Single-breasted, two buttons', 'Notch lapels', 'Half lined', 'Dry clean recommended']],
            ['slug' => 'olive-velvet-blazer', 'name' => 'Olive Velvet Blazer', 'gender' => 'men', 'category' => 'Blazers', 'price' => 68000, 'compare_at' => 78000,
                'images' => ['08.jpg'], 'color' => ['Olive', '#8a9a2b'], 'stock' => ['M' => 2, 'L' => 3, 'XL' => 1], 'best' => true,
                'summary' => 'A bright olive velvet blazer with print-lined cuffs. Made for launches, parties and red carpets.',
                'details' => ['Shawl lapel', 'Ankara-trimmed cuffs', 'Fully lined', 'Dry clean only']],
            ['slug' => 'charcoal-pinstripe-kaftan', 'name' => 'Charcoal Pinstripe Kaftan', 'gender' => 'men', 'category' => 'Kaftans', 'price' => 42000,
                'images' => ['32.jpg'], 'color' => ['Charcoal', '#2d2d33'], 'stock' => ['S' => 2, 'M' => 5, 'L' => 5, 'XL' => 3, 'XXL' => 1], 'new' => true,
                'summary' => 'A sharp charcoal kaftan in a fine pinstripe, with a plain placket and chest pocket.',
                'details' => ['Long sleeves, round neck', 'Contrast placket', 'Matching trousers', 'Wool-blend suiting']],
            ['slug' => 'slate-senator-set', 'name' => 'Slate Senator Set', 'gender' => 'men', 'category' => 'Kaftans', 'price' => 39000,
                'images' => ['27.jpg'], 'color' => ['Slate', '#4b5160'], 'stock' => ['M' => 4, 'L' => 5, 'XL' => 4, 'XXL' => 2], 'best' => true,
                'summary' => 'A clean slate-grey senator with a hidden placket. The everyday staple that still looks dressed.',
                'details' => ['Long sleeves', 'Concealed placket', 'Matching trousers', 'Cotton blend']],
            ['slug' => 'print-panel-shirt', 'name' => 'Print Panel Shirt', 'gender' => 'men', 'category' => 'Shirts', 'price' => 23000,
                'images' => ['31.jpg'], 'color' => ['Brown Print', '#7a5230'], 'stock' => ['M' => 4, 'L' => 5, 'XL' => 3],
                'summary' => 'A short-sleeve shirt with a bold print front and plain black sleeves and back.',
                'details' => ['Short sleeves', 'Print front panel', 'Round neck', 'Cotton']],
            ['slug' => 'navy-colour-block-shirt', 'name' => 'Navy Colour-Block Shirt', 'gender' => 'men', 'category' => 'Shirts', 'price' => 26000,
                'images' => ['33.jpg'], 'color' => ['Navy & White', '#1f2f4f'], 'stock' => ['M' => 3, 'L' => 4, 'XL' => 3, 'XXL' => 2],
                'summary' => 'Navy, white and washed-denim panels in one long-sleeve shirt. Easy to wear, hard to miss.',
                'details' => ['Long sleeves', 'Three-tone panels', 'Curved hem', 'Cotton']],
            ['slug' => 'zigzag-print-overshirt', 'name' => 'Zigzag Print Overshirt', 'gender' => 'men', 'category' => 'Shirts', 'price' => 27000,
                'images' => ['k001.jpg'], 'color' => ['Green & Pink', '#7ccf5a'], 'stock' => ['S' => 2, 'M' => 4, 'L' => 3, 'XL' => 2], 'new' => true,
                'summary' => 'A loud zigzag print overshirt with a half zip. Throw it on over jeans.',
                'details' => ['Long sleeves', 'Half-zip neck', 'Contrast print hem', 'Cotton wax print']],
            ['slug' => 'navy-track-set-ankara-trim', 'name' => 'Navy Track Set with Ankara Trim', 'gender' => 'men', 'category' => 'Two-Piece Sets', 'price' => 35000,
                'images' => ['34.jpg'], 'color' => ['Navy', '#1d2440'], 'stock' => ['S' => 2, 'M' => 5, 'L' => 5, 'XL' => 3],
                'summary' => 'A smart navy zip jacket and trousers, finished with ankara trim at the waist and cuffs.',
                'details' => ['Zip-front jacket', 'Tapered trousers', 'Ankara trims', 'Stretch knit']],
            ['slug' => 'mocha-top-cream-trousers', 'name' => 'Mocha Top & Cream Trousers', 'gender' => 'men', 'category' => 'Two-Piece Sets', 'price' => 31000,
                'images' => ['WhatsApp%20Image%202025-01-28%20at%2017.26.59_b20f3a9a.jpg'], 'color' => ['Mocha', '#8a6e57'], 'stock' => ['M' => 3, 'L' => 4, 'XL' => 2],
                'summary' => 'A soft mocha top with a relaxed fit, over easy cream trousers. Minimal and comfortable.',
                'details' => ['Three-quarter sleeves', 'Dropped shoulders', 'Elastic-back waist', 'Cotton knit']],
            ['slug' => 'two-tone-stripe-senator', 'name' => 'Two-Tone Stripe Senator', 'gender' => 'men', 'category' => 'Two-Piece Sets', 'price' => 44000,
                'images' => ['k012.jpg', '17.jpg'], 'color' => ['Cream & Stripe', '#d8d3c4'], 'stock' => ['M' => 2, 'L' => 3, 'XL' => 3, 'XXL' => 1],
                'summary' => 'A cream top with striped sleeves and a diagonal stripe panel, over matching striped trousers.',
                'details' => ['Long sleeves', 'Diagonal stripe panel', 'Matching trousers', 'Cotton blend']],
        ];
    }
}
