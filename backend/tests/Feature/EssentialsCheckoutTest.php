<?php

namespace Tests\Feature;

use App\Models\EssentialsOrder;
use App\Models\EssentialsPickupPoint;
use App\Models\EssentialsProduct;
use App\Models\EssentialsVariant;
use App\Models\Payment;
use App\Models\User;
use App\Services\EssentialsPaymentService;
use Database\Seeders\EssentialsCatalogueSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\Feature\Concerns\EssentialsOrderHelpers;
use Tests\TestCase;

/**
 * Koje Essentials phase 2: pricing, checkout, payment confirmation and stock.
 */
class EssentialsCheckoutTest extends TestCase
{
    use EssentialsOrderHelpers, RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(EssentialsCatalogueSeeder::class);
        $this->fakeGateway();
    }

    public function test_quote_prices_from_the_database_and_ignores_client_prices(): void
    {
        $res = $this->postJson('/api/essentials/cart/quote', [
            'items' => [
                ['slug' => 'navy-panel-kaftan', 'size' => 'M', 'color' => 'Navy', 'qty' => 2, 'price' => 1],
                ['slug' => 'teal-belted-shirt-set', 'size' => 'L', 'color' => 'teal', 'qty' => 1],
            ],
            'method' => 'delivery',
            'zone_id' => $this->zone()->id,
            'total' => 5,
        ])->assertOk();

        $res->assertJsonPath('data.subtotal', 108000)   // 2 × 38,000 + 32,000 sale price
            ->assertJsonPath('data.delivery_fee', 3500)
            ->assertJsonPath('data.total', 111500)
            ->assertJsonPath('data.problems', 0)
            ->assertJsonPath('data.place.name', 'Lagos Mainland');
        $this->assertArrayNotHasKey('stock', $res->json('data.lines.0'));
    }

    public function test_quote_flags_sold_out_short_and_removed_lines(): void
    {
        EssentialsProduct::where('slug', 'olive-patchwork-kaftan')->update(['is_published' => false]);

        $res = $this->postJson('/api/essentials/cart/quote', [
            'items' => [
                ['slug' => 'ankara-contrast-shirt', 'size' => 'M', 'color' => 'Red & Gold', 'qty' => 1],   // 0 left
                ['slug' => 'navy-panel-kaftan', 'size' => 'XL', 'color' => 'Navy', 'qty' => 5],          // 2 left
                ['slug' => 'olive-patchwork-kaftan', 'size' => 'M', 'color' => 'Olive', 'qty' => 1],      // hidden
                ['slug' => 'navy-panel-kaftan', 'size' => 'M', 'color' => 'Purple', 'qty' => 1],         // no such colour
            ],
            'method' => 'pickup',
            'pickup_id' => EssentialsPickupPoint::first()->id,
        ])->assertOk();

        $this->assertSame(['sold_out', 'only_n_left', 'removed', 'removed'], array_column($res->json('data.lines'), 'problem'));
        $this->assertSame(2, $res->json('data.lines.1.available'));
        $res->assertJsonPath('data.problems', 4)->assertJsonPath('data.delivery_fee', 0);
    }

    public function test_checkout_creates_a_pending_order_with_copied_prices(): void
    {
        $res = $this->postJson('/api/essentials/checkout', $this->order())->assertCreated();

        $this->assertStringStartsWith('https://gateway.test/pay/', $res->json('data.authorization_url'));

        $order = EssentialsOrder::where('reference', $res->json('data.reference'))->first();
        $this->assertSame(EssentialsOrder::STATUS_PENDING, $order->status);
        $this->assertSame('ada@example.com', $order->email);
        $this->assertSame('Lagos Mainland', $order->place_name);
        $this->assertEquals(111500, $order->total);
        $this->assertCount(2, $order->items);
        $this->assertEquals(32000, $order->items[1]->unit_price);
        $this->assertEquals(111500, $order->payments()->first()->amount);

        // Nothing taken until payment is confirmed.
        $this->assertSame(6, $this->stock('navy-panel-kaftan', 'M'));
    }

    public function test_checkout_refuses_a_cart_with_problems_and_bad_details(): void
    {
        $this->postJson('/api/essentials/checkout', $this->order(['items' => [
            ['slug' => 'ankara-contrast-shirt', 'size' => 'M', 'color' => 'Red & Gold', 'qty' => 1],
        ]]))->assertUnprocessable()->assertJsonPath('quote.problems', 1)->assertJsonValidationErrors('items');

        $this->postJson('/api/essentials/checkout', $this->order(['address' => '', 'email' => 'nope']))
            ->assertUnprocessable()->assertJsonValidationErrors(['address', 'email']);

        $this->postJson('/api/essentials/checkout', $this->order(['zone_id' => 999]))
            ->assertUnprocessable()->assertJsonValidationErrors('zone_id');

        $this->assertSame(0, EssentialsOrder::count());
    }

    public function test_pickup_orders_need_no_address(): void
    {
        $point = EssentialsPickupPoint::first();
        [$order] = $this->place(['method' => 'pickup', 'zone_id' => null, 'pickup_id' => $point->id, 'address' => null, 'city' => null, 'state' => null]);

        $this->assertSame('pickup', $order->method);
        $this->assertNull($order->address);
        $this->assertEquals(108000, $order->total);
        $this->assertStringContainsString('Akowonjo', $order->place_detail);
    }

    public function test_signed_in_customers_are_linked(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        [$order] = $this->place();
        $this->assertSame($user->id, $order->user_id);
    }

    public function test_verified_payment_marks_paid_and_takes_stock_once(): void
    {
        [$order, $ref] = $this->place();

        $this->postJson('/api/essentials/checkout/verify', ['reference' => $ref])
            ->assertOk()
            ->assertJsonPath('data.paid', true)
            ->assertJsonPath('data.reference', $order->reference)
            ->assertJsonCount(2, 'data.items');

        // Webhook arrives too, then the thank-you page is reloaded.
        $this->postJson('/api/webhooks/payments', ['data' => ['reference' => $ref]])->assertOk();
        $this->postJson('/api/essentials/checkout/verify', ['reference' => $ref])->assertOk();

        $order->refresh();
        $this->assertSame(EssentialsOrder::STATUS_PAID, $order->status);
        $this->assertNotNull($order->paid_at);
        $this->assertFalse($order->needs_attention);
        $this->assertSame(4, $this->stock('navy-panel-kaftan', 'M'));   // 6 − 2, once
        $this->assertSame(3, $this->stock('teal-belted-shirt-set', 'L'));
        $this->assertTrue($order->payments()->first()->isConfirmed());
        $this->assertSame(2, $order->events()->count());   // placed, paid
    }

    public function test_the_webhook_alone_settles_the_order(): void
    {
        [$order, $ref] = $this->place();

        $this->postJson('/api/webhooks/payments', ['data' => ['reference' => $ref]])->assertOk();

        $this->assertSame(EssentialsOrder::STATUS_PAID, $order->fresh()->status);
        $this->assertSame(4, $this->stock('navy-panel-kaftan', 'M'));
    }

    public function test_amount_mismatch_is_not_marked_paid(): void
    {
        [$order, $ref] = $this->place();
        $this->fakeGateway(['amount' => 100]);

        $this->postJson('/api/essentials/checkout/verify', ['reference' => $ref])
            ->assertOk()->assertJsonPath('data.paid', false);

        $this->assertSame(EssentialsOrder::STATUS_PENDING, $order->fresh()->status);
        $this->assertSame(6, $this->stock('navy-panel-kaftan', 'M'));
    }

    public function test_a_failed_payment_leaves_the_order_unpaid(): void
    {
        [$order, $ref] = $this->place();
        $this->fakeGateway(['status' => 'failed']);

        $this->postJson('/api/essentials/checkout/verify', ['reference' => $ref])->assertJsonPath('data.paid', false);
        $this->assertSame(EssentialsOrder::STATUS_PENDING, $order->fresh()->status);
    }

    public function test_last_piece_race_flags_the_second_order_and_never_goes_negative(): void
    {
        $xl = ['items' => [['slug' => 'navy-panel-kaftan', 'size' => 'XL', 'color' => 'Navy', 'qty' => 2]]];  // 2 left

        [$first, $ref1] = $this->place($xl);
        [$second, $ref2] = $this->place($xl);   // both pass the soft check

        $this->postJson('/api/essentials/checkout/verify', ['reference' => $ref1])->assertJsonPath('data.paid', true);
        $this->postJson('/api/essentials/checkout/verify', ['reference' => $ref2])->assertJsonPath('data.paid', true);

        $this->assertFalse($first->fresh()->needs_attention);
        $this->assertTrue($second->fresh()->needs_attention);
        $this->assertStringContainsString('2 short', $second->fresh()->attention_note);
        $this->assertSame(0, $this->stock('navy-panel-kaftan', 'XL'));
        $this->assertGreaterThanOrEqual(0, EssentialsVariant::min('stock'));
    }

    public function test_unknown_reference_is_404(): void
    {
        $this->postJson('/api/essentials/checkout/verify', ['reference' => 'nope'])->assertNotFound();
    }

    public function test_cancel_job_only_cancels_old_unpaid_orders(): void
    {
        [$old] = $this->place();
        [$recent] = $this->place();
        [$paidOld, $paidRef] = $this->place();
        app(EssentialsPaymentService::class)->completeFromReference($paidRef);

        EssentialsOrder::whereKey([$old->id, $paidOld->id])->update(['created_at' => now()->subHours(25)]);

        $this->artisan('essentials:cancel-unpaid')->assertSuccessful();

        $this->assertSame(EssentialsOrder::STATUS_CANCELLED, $old->fresh()->status);
        $this->assertSame(Payment::STATUS_ABANDONED, $old->payments()->first()->status);
        $this->assertSame(EssentialsOrder::STATUS_PENDING, $recent->fresh()->status);
        $this->assertSame(EssentialsOrder::STATUS_PAID, $paidOld->fresh()->status);
    }

    public function test_a_late_payment_on_a_cancelled_order_is_accepted_and_flagged(): void
    {
        [$order, $ref] = $this->place();
        EssentialsOrder::whereKey($order->id)->update(['created_at' => now()->subHours(25)]);
        $this->artisan('essentials:cancel-unpaid');

        $this->postJson('/api/essentials/checkout/verify', ['reference' => $ref])->assertJsonPath('data.paid', true);

        $order->refresh();
        $this->assertSame(EssentialsOrder::STATUS_PAID, $order->status);
        $this->assertTrue($order->needs_attention);
        $this->assertNull($order->cancelled_at);
    }

    public function test_products_with_orders_cannot_be_deleted(): void
    {
        $this->place();
        Sanctum::actingAs(User::factory()->create(['role' => User::ROLE_ADMIN]));

        $this->deleteJson('/api/admin/essentials/products/navy-panel-kaftan')->assertUnprocessable();
        $this->deleteJson('/api/admin/essentials/products/camel-maxi-kaftan')->assertOk();
    }
}
