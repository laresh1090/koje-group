<?php

namespace Database\Seeders;

use App\Models\OriginalsCollection;
use App\Models\OriginalsOutfit;
use Illuminate\Database\Seeder;

/**
 * The starting Koje Originals catalogue: three collections and the outfits
 * photographed in frontend/public/images/i.
 *
 * Names, descriptions and prices are placeholders for the team to edit in the
 * admin. Safe to re-run: it only ADDS what is missing — a collection whose
 * slug is not there, an outfit whose name is not there — and never changes
 * rows that exist, so admin edits survive. A seeded outfit the admin deleted
 * comes back on a re-run; unpublish it instead to keep it hidden.
 *
 *   php artisan db:seed --class=OriginalsCatalogueSeeder
 */
class OriginalsCatalogueSeeder extends Seeder
{
    public function run(): void
    {
        $f = [
            'ankara' => ['Ankara', 'Bold prints, cotton wax', 45000],
            'adire' => ['Adire', 'Hand-dyed indigo cotton', 60000],
            'linen' => ['Linen', 'Light and breathable', 75000],
            'lace' => ['Lace', 'Rich texture for occasions', 120000],
            'asooke' => ['Aso-oke', 'Hand-woven, ceremonial', 180000],
            'silk' => ['Silk', 'Soft drape, subtle sheen', 150000],
            'cashmere' => ['Cashmere wool', 'Fine suiting wool', 220000],
        ];

        $collections = [
            'heritage' => ['Heritage', 'Senators, kaftans and embroidered sets, cut with modern precision.', '23.jpg'],
            'occasion' => ['Occasion', 'Tuxedos and gowns for weddings and the nights worth dressing for.', '02.jpg'],
            'everyday-luxe' => ['Everyday Luxe', 'Bold prints and easy sets you will reach for every week.', '30.jpg'],
        ];

        $ids = [];
        $i = 0;
        foreach ($collections as $slug => [$name, $tagline, $cover]) {
            $ids[$slug] = OriginalsCollection::firstOrCreate(['slug' => $slug], [
                'name' => $name,
                'tagline' => $tagline,
                'cover_image' => "/images/i/{$cover}",
                'position' => $i++,
            ])->id;
        }

        // [collection, name, gender, summary, description, lead time, details, images, fabrics, featured]
        $outfits = [
            ['heritage', 'Midnight Senator', 'men', 'A navy senator with a gold diagonal trim.',
                'A long navy senator top with a single gold line running from shoulder to hem, worn with slim matching trousers. Cut to your shoulders and chest so it sits sharp without bulk.',
                '2–3 weeks', ['Top and trousers', 'Gold diagonal trim', 'Concealed side pockets'], ['1.jpg', '2.jpg'], ['cashmere', 'linen', 'lace'], true],
            ['heritage', 'Royal Embroidered Set', 'men', 'A wide-sleeve top with tonal embroidery.',
                'A relaxed, wide-sleeve top in deep burgundy with embroidery down the chest, over matching trousers. Made for celebrations, Sunday service and every moment that calls for presence.',
                '3–4 weeks', ['Top and trousers', 'Hand-finished embroidery', 'Matching cap on request'], ['3.jpg', '11.jpg', '8.jpg'], ['asooke', 'cashmere', 'linen'], true],
            ['heritage', 'Blush Kaftan & Fila', 'men', 'A blush kaftan with a contrast wrap panel and cap.',
                'A soft blush kaftan with a contrast panel that wraps from the collar across the chest, finished with a matching fila. Elegant enough for weddings, easy enough for family occasions.',
                '2–3 weeks', ['Kaftan, trousers and fila', 'Contrast wrap panel', 'Side slits for movement'], ['23.jpg', '22.jpg', '24.jpg'], ['linen', 'cashmere', 'lace'], false],
            ['heritage', 'Check Panel Kaftan', 'men', 'Blue check with a bold colour-block front.',
                'A long kaftan in blue check with a colour-blocked front panel and matching trousers. A modern take on a classic, cut to your measurements.',
                '2–3 weeks', ['Kaftan and trousers', 'Colour-block front panel', 'Round neck'], ['12.jpg', '13.jpg', '14.jpg', 'k011.jpg'], ['linen', 'ankara', 'cashmere'], false],
            ['heritage', 'Caramel Drape Kaftan', 'women', 'A flowing kaftan with a matching drape scarf.',
                'A floor-length kaftan in warm caramel with a soft drape scarf. Light and graceful, it moves beautifully and is sized to your bust and height.',
                '1–2 weeks', ['Kaftan and drape scarf', 'Floor length', 'Relaxed fit'], ['37.jpg', '38.jpg', 'k008.jpg', 'k013.jpg'], ['silk', 'linen', 'lace'], true],

            ['occasion', 'Jade Jacquard Tuxedo', 'men', 'A jacquard dinner jacket with satin lapels.',
                'A statement dinner jacket in jade jacquard with black satin lapels, worn with a crisp shirt and bow tie. Tailored to your chest, waist and sleeve length.',
                '3–4 weeks', ['Jacket and trousers', 'Satin shawl lapels', 'Fully lined'], ['01.jpg'], ['cashmere', 'silk'], false],
            ['occasion', 'Floral Tuxedo', 'men', 'A black-and-white floral dinner jacket.',
                'A bold floral jacket with black satin shawl lapels, paired with black trousers. Made for grooms, groomsmen and guests who want to be remembered.',
                '3–4 weeks', ['Jacket and trousers', 'Satin shawl lapels', 'Fully lined'], ['02.jpg', '03.jpg'], ['cashmere', 'silk'], true],
            ['occasion', 'Classic Black Tuxedo', 'men', 'A timeless black tuxedo with a textured weave.',
                'A classic black tuxedo in a subtly textured fabric, cut close to the body. The one every wardrobe needs, made to fit you exactly.',
                '3–4 weeks', ['Jacket and trousers', 'Peak lapels', 'Fully lined'], ['04.jpg', '07.jpg'], ['cashmere', 'silk'], false],
            ['occasion', 'Ivory Panel Gown', 'women', 'An ivory gown with a printed waist panel.',
                'An ivory wrap gown with a bold printed waist panel and trim, and a high front slit. Striking for engagements, dinners and celebrations.',
                '3–4 weeks', ['Wrap gown', 'Printed waist panel', 'Front slit'], ['k010.jpg', 'k009.jpg'], ['silk', 'linen', 'lace'], true],

            ['everyday-luxe', 'Sunburst Ankara Shirt', 'men', 'A statement print shirt with contrast sleeves.',
                'A long-sleeve shirt in a bold sunburst print, with a contrast panel and sleeves. Wear it with jeans or tailored trousers.',
                '1–2 weeks', ['Shirt only', 'Contrast sleeves', 'Print placement matched by hand'], ['30.jpg', '28.jpg', '29.jpg'], ['ankara', 'adire'], true],
            ['everyday-luxe', 'Teal Belted Set', 'men', 'A belted shirt-jacket with matching shorts.',
                'A teal shirt-jacket with patch pockets and a tie belt, paired with tailored shorts. Smart-casual for weekends and warm days.',
                '1–2 weeks', ['Shirt-jacket and shorts', 'Tie belt', 'Patch pockets'], ['9.jpg', '10.jpg'], ['linen', 'ankara'], false],
            ['everyday-luxe', 'Panel Short-Sleeve Shirt', 'men', 'A short-sleeve shirt with a woven front panel.',
                'A short-sleeve shirt with a woven check panel down the front. Easy to wear, sharp enough for the office.',
                '1–2 weeks', ['Shirt only', 'Woven front panel', 'Round neck'], ['4.jpg', '7.jpg'], ['linen', 'ankara', 'adire'], false],
            ['everyday-luxe', 'Adire Halter Dress', 'women', 'A hand-dyed adire maxi with a halter neck.',
                'A flowing halter-neck maxi in hand-dyed indigo adire, with a matching head wrap. Cut to your bust and waist so it skims without clinging.',
                '1–2 weeks', ['Maxi dress and head wrap', 'Halter neck', 'Hand-dyed fabric'], ['012.jpg', '010.jpg', '09.jpg'], ['adire', 'ankara', 'silk'], false],
            ['everyday-luxe', 'Organza & Print Set', 'women', 'A sheer organza top with printed trousers.',
                'A cropped sheer organza top with full sleeves, over high-waisted printed trousers. Playful, bold and made to your measurements.',
                '1–2 weeks', ['Top and trousers', 'Sheer organza sleeves', 'High waist'], ['39.jpg'], ['ankara', 'silk'], false],
            ['everyday-luxe', 'Mocha Knit Set', 'men', 'A relaxed top with cream trousers.',
                'A soft mocha top with dropped shoulders, worn with relaxed cream trousers. Minimal, comfortable and still made to fit you.',
                '1–2 weeks', ['Top and trousers', 'Dropped shoulders', 'Elastic-back waist'], ['013.jpg', 'WhatsApp%20Image%202025-01-28%20at%2017.26.59_99432262.jpg'], ['linen', 'cashmere'], false],

            // ---------------- added December 2026 ----------------
            ['heritage', 'Forest Patchwork Senator', 'men', 'An olive senator with a woven patchwork front.',
                'A long olive senator with a patchwork panel of woven check down the front, over matching trousers. Grounded and quietly rich, cut to your chest and shoulders.',
                '2–3 weeks', ['Top and trousers', 'Woven patchwork panel', 'Round neck'], ['19.jpg'], ['linen', 'cashmere', 'asooke'], true],
            ['heritage', 'Check & Sky Senator with Fila', 'men', 'Brown check with a sky-blue panel and matching cap.',
                'A brown check senator with a sky-blue panel sweeping across the front, worn with check trousers and a matching fila. Made for owambe and family occasions.',
                '2–3 weeks', ['Top, trousers and fila', 'Contrast front panel', 'Side slits'], ['21.jpg'], ['cashmere', 'linen'], false],
            ['heritage', 'Sheer-Yoke Black Senator', 'men', 'A black senator with a sheer striped yoke.',
                'A short black senator top with a sheer striped yoke across the chest and shoulders, over slim black trousers, finished with an embroidered cap.',
                '2–3 weeks', ['Top, trousers and cap', 'Sheer striped yoke', 'Embroidered cap'], ['k002.jpg'], ['linen', 'lace', 'cashmere'], false],
            ['heritage', 'Two-Tone Stripe Senator', 'men', 'A cream senator with a diagonal stripe panel.',
                'A cream top cut on the bias with a striped diagonal panel and striped sleeves, over matching striped trousers. Smart, relaxed and made to your measurements.',
                '1–2 weeks', ['Top and trousers', 'Diagonal stripe panel', 'Striped sleeves'], ['k012.jpg', '17.jpg'], ['linen', 'cashmere'], false],

            ['occasion', 'Crimson Ankara Suit', 'men', 'A red-and-gold print suit for the boldest guest.',
                'A two-piece suit in a crimson and gold ankara print, with a matching shirt. For the guest who wants every photo to find them first.',
                '3–4 weeks', ['Jacket, trousers and shirt', 'All-over print', 'Fully lined'], ['k007.jpg'], ['ankara', 'silk'], true],
            ['occasion', 'Midnight Dinner Suit', 'men', 'A sleek black dinner suit with silk lapels.',
                'A slim black dinner suit with silk-faced lapels, worn with a white shirt and bow tie. Quiet, sharp and cut close to you.',
                '3–4 weeks', ['Jacket and trousers', 'Silk-faced lapels', 'Fully lined'], ['k003.jpg'], ['cashmere', 'silk'], false],
            ['occasion', 'Champagne Three-Piece Suit', 'men', 'A champagne suit with a cream waistcoat.',
                'A champagne three-piece with a cream waistcoat, made for grooms and the men standing beside them. Tailored to your chest, waist and leg.',
                '4–5 weeks', ['Jacket, waistcoat and trousers', 'Peak lapels', 'Fully lined'], ['ko4-web.jpg'], ['cashmere', 'linen', 'silk'], true],
            ['occasion', 'Ivory Three-Piece Suit', 'men', 'An ivory suit with a brocade waistcoat.',
                'An ivory jacket and trousers with a brocade waistcoat. A wedding-day classic, cut to fit you exactly.',
                '4–5 weeks', ['Jacket, waistcoat and trousers', 'Brocade waistcoat', 'Fully lined'], ['ko77-web.jpg'], ['cashmere', 'silk', 'lace'], false],
            ['occasion', 'Lace Bridal Gown', 'women', 'A long-sleeve lace gown with a full skirt.',
                'A bridal gown with sheer long sleeves, hand-placed lace across the bodice and a full tulle skirt. Made over several fittings so it is yours alone.',
                '6–8 weeks', ['Gown', 'Hand-placed lace', 'Fittings included'], ['ko9.jpeg', 'ko8.jpg'], ['lace', 'silk'], true],
            ['occasion', 'Gele & Ankara Wrap', 'women', 'A rich ankara wrap with a matching gele.',
                'A flowing wrap in a deep floral ankara with a matching gele, styled for weddings and celebrations.',
                '2–3 weeks', ['Wrap, top and gele', 'Matching gele', 'Hand-finished hems'], ['ko7.jpg'], ['ankara', 'silk', 'asooke'], false],
        ];

        // New outfits go after whatever is already listed.
        $position = (int) OriginalsOutfit::max('position') + 1;
        $added = 0;

        foreach ($outfits as [$col, $name, $gender, $summary, $description, $lead, $details, $images, $fabrics, $featured]) {
            if (OriginalsOutfit::where('name', $name)->exists()) {
                continue;
            }

            $outfit = OriginalsOutfit::create([
                'originals_collection_id' => $ids[$col],
                'name' => $name,
                'gender' => $gender,
                'summary' => $summary,
                'description' => $description,
                'lead_time' => $lead,
                'details' => $details,
                'is_featured' => $featured,
                'position' => $position++,
            ]);
            $added++;

            foreach ($images as $i => $file) {
                $outfit->images()->create(['path' => "/images/i/{$file}", 'position' => $i]);
            }

            foreach ($fabrics as $i => $key) {
                [$fname, $note, $price] = $f[$key];
                $outfit->fabrics()->create(['name' => $fname, 'note' => $note, 'price' => $price, 'position' => $i]);
            }
        }

        $this->command?->info("Koje Originals: {$added} outfit(s) added.");
    }
}
