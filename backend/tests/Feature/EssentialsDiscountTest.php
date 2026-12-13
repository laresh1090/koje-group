<?php

namespace Tests\Feature;

use App\Models\EssentialsCategory;
use App\Models\EssentialsDiscount;
use App\Models\EssentialsOrder;
use App\Models\EssentialsPickupPoint;
use App\Models\User;
use Database\Seeders\EssentialsCatalogueSeeder;
use Database\Seeders\EssentialsDiscountSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;
use Tests\Feature\Concerns\EssentialsOrderHelpers;
use Tests\TestCase;

/**
 * Koje Essentials discount codes (master plan §11).
 *
 * The default test cart: 2 × navy kaftan (₦38,000, men) + teal set on sale
 * (₦32,000, was ₦40,000, men) = ₦108,000, plus ₦3,500 Lagos Mainland delivery.
 */
class EssentialsDiscountTest extends TestCase
{
    use EssentialsOrderHelpers, RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(EssentialsCatalogueSeeder::class);
        $this->seed(EssentialsDiscountSeeder::class);
        $this->fakeGateway();
        Mail::fake();
    }

    protected function code(array $attrs = []): EssentialsDiscount
    {
        return EssentialsDiscount::create(['code' => 'save', 'type' => 'percent', 'value' => 10, 'applies_to' => 'all', ...$attrs]);
    }

    protected function quote(string $code, array $extra = [])
    {
        $o = $this->order();

        return $this->postJson('/api/essentials/cart/quote', [
            'items' => $o['items'], 'method' => 'delivery', 'zone_id' => $o['zone_id'], 'code' => $code, ...$extra,
        ])->assertOk();
    }

    protected function pay(EssentialsOrder $order): EssentialsOrder
    {
        $ref = $order->payments()->first()->provider_reference;
        $this->postJson('/api/essentials/checkout/verify', ['reference' => $ref])->assertOk();

        return $order->fresh();
    }

    public function test_percent_code_takes_off_the_subtotal_including_sale_prices(): void
    {
        $this->code();

        $this->quote(' save ')
            ->assertJsonPath('data.discount', 10800)   // 10% of 108,000 (sale price, not the old price)
            ->assertJsonPath('data.discount_code.code', 'SAVE')
            ->assertJsonPath('data.discount_code.label', '10% off')
            ->assertJsonPath('data.code_error', null)
            ->assertJsonPath('data.total', 100700);    // 108,000 − 10,800 + 3,500
    }

    public function test_fixed_code_never_goes_below_zero(): void
    {
        $this->code(['type' => 'fixed', 'value' => 500000]);

        $this->quote('SAVE')->assertJsonPath('data.discount', 108000)->assertJsonPath('data.total', 3500);
    }

    public function test_free_delivery_code(): void
    {
        $this->code(['type' => 'free_delivery', 'value' => 0]);

        $this->quote('SAVE')->assertJsonPath('data.discount', 3500)->assertJsonPath('data.total', 108000);
    }

    public function test_free_delivery_on_free_pickup_does_nothing(): void
    {
        $this->code(['type' => 'free_delivery', 'value' => 0]);

        $this->quote('SAVE', ['method' => 'pickup', 'zone_id' => null, 'pickup_id' => EssentialsPickupPoint::first()->id])
            ->assertJsonPath('data.discount', 0)
            ->assertJsonPath('data.code_error', null)
            ->assertJsonPath('data.total', 108000);
    }

    public function test_codes_that_cannot_be_used_say_why(): void
    {
        $cases = [
            'NOPE' => [null, "That code isn't valid."],
            'OFF' => [['is_active' => false], "That code isn't valid."],
            'SOON' => [['starts_at' => now()->addDay()], "That code isn't active yet."],
            'OLD' => [['ends_at' => now()->subDay()], 'That code has expired.'],
            'GONE' => [['max_uses' => 1], 'That code has been fully used.'],
            'BIG' => [['min_subtotal' => 200000], 'Spend at least ₦200,000 to use that code.'],
            'WOMEN' => [['applies_to' => 'women'], "That code doesn't apply to the items in your bag."],
        ];

        foreach ($cases as $code => [$attrs, $message]) {
            if ($attrs !== null) {
                $d = $this->code(['code' => $code, ...$attrs]);
                if ($code === 'GONE') {
                    $d->forceFill(['uses' => 1])->save();
                }
            }

            $this->quote($code)
                ->assertJsonPath('data.code_error', $message)
                ->assertJsonPath('data.discount', 0)
                ->assertJsonPath('data.total', 111500);
        }
    }

    public function test_category_code_only_counts_its_lines(): void
    {
        $kaftans = EssentialsCategory::where(['gender' => 'men', 'name' => 'Kaftans'])->value('id');
        $this->code(['applies_to' => 'categories', 'category_ids' => [$kaftans]]);

        $this->quote('SAVE')->assertJsonPath('data.discount', 7600);   // 10% of the 2 kaftans only
    }

    public function test_checkout_charges_the_discounted_total_and_counts_the_use_only_once_paid(): void
    {
        $d = $this->code();

        [$order] = $this->place(['code' => 'save']);

        $this->assertSame('SAVE', $order->discount_code);
        $this->assertEquals(10800, $order->discount);
        $this->assertEquals(100700, $order->total);
        $this->assertEquals(100700, $order->payments()->first()->amount);
        $this->assertSame(0, $d->fresh()->uses);   // not paid yet: nothing burnt

        $order = $this->pay($order);
        $this->postJson('/api/webhooks/payments', ['data' => ['reference' => $order->payments()->first()->provider_reference]]);

        $this->assertSame(1, $d->fresh()->uses);
        $this->assertSame(1, $d->redemptions()->count());
        $this->assertEquals(10800, $d->redemptions()->first()->amount);
    }

    public function test_checkout_refuses_a_code_that_no_longer_works(): void
    {
        $this->code(['ends_at' => now()->subMinute()]);

        $this->postJson('/api/essentials/checkout', $this->order(['code' => 'SAVE']))
            ->assertUnprocessable()
            ->assertJsonValidationErrors('code')
            ->assertJsonPath('quote.total', 111500);
        $this->assertSame(0, EssentialsOrder::count());
    }

    public function test_once_per_email(): void
    {
        $this->code(['max_uses_per_email' => 1]);

        $this->pay($this->place(['code' => 'SAVE'])[0]);

        $this->postJson('/api/essentials/checkout', $this->order(['code' => 'SAVE']))
            ->assertUnprocessable()
            ->assertJsonPath('errors.code.0', "You've already used that code.");
        // Someone else can still use it.
        $this->place(['code' => 'SAVE', 'email' => 'bola@example.com']);
        // The quote checks it too once it knows the email.
        $this->quote('SAVE', ['email' => 'ADA@example.com'])->assertJsonPath('data.code_error', "You've already used that code.");
    }

    public function test_welcome10_is_for_a_first_order_only(): void
    {
        $this->quote('welcome10', ['email' => 'ada@example.com'])->assertJsonPath('data.discount', 10800);

        $this->pay($this->place()[0]);   // Ada's first order, no code

        $this->quote('WELCOME10', ['email' => 'ada@example.com'])
            ->assertJsonPath('data.code_error', 'That code is for a first order only.');
    }

    public function test_two_orders_paying_for_the_last_use_are_both_honoured_and_flagged(): void
    {
        $d = $this->code(['max_uses' => 1]);

        // Both start checkout while one use is left.
        [$first] = $this->place(['code' => 'SAVE']);
        [$second] = $this->place(['code' => 'SAVE', 'email' => 'bola@example.com']);

        $this->assertFalse($this->pay($first)->needs_attention);
        $second = $this->pay($second);

        $this->assertSame('paid', $second->status);
        $this->assertTrue($second->needs_attention);
        $this->assertStringContainsString('past its limit', $second->attention_note);
        $this->assertSame(2, $d->fresh()->uses);
    }

    public function test_cancelling_an_order_gives_the_code_back(): void
    {
        $d = $this->code(['max_uses' => 1]);
        $order = $this->pay($this->place(['code' => 'SAVE'])[0]);
        $this->assertSame(1, $d->fresh()->uses);

        Sanctum::actingAs(User::factory()->create(['role' => User::ROLE_ADMIN]));
        $this->postJson("/api/admin/essentials/orders/{$order->reference}/status", ['status' => 'cancelled'])->assertOk();

        $this->assertSame(0, $d->fresh()->uses);
        $this->assertSame(0, $d->redemptions()->count());
    }

    public function test_admin_manages_codes(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => User::ROLE_ADMIN]));

        $id = $this->postJson('/api/admin/essentials/discounts', [
            'code' => 'xmas-25', 'type' => 'percent', 'value' => 25, 'applies_to' => 'all', 'max_uses' => 100,
        ])->assertCreated()->assertJsonPath('data.code', 'XMAS-25')->assertJsonPath('data.state', 'live')->json('data.id');

        $this->postJson('/api/admin/essentials/discounts', ['code' => 'XMAS-25', 'type' => 'fixed', 'value' => 1, 'applies_to' => 'all'])
            ->assertJsonValidationErrors('code');
        $this->postJson('/api/admin/essentials/discounts', ['code' => 'BAD CODE!', 'type' => 'percent', 'value' => 150, 'applies_to' => 'all'])
            ->assertJsonValidationErrors('code');
        $this->postJson('/api/admin/essentials/discounts', ['code' => 'CATS', 'type' => 'percent', 'value' => 5, 'applies_to' => 'categories'])
            ->assertJsonValidationErrors('category_ids');

        $this->putJson("/api/admin/essentials/discounts/{$id}", [
            'code' => 'XMAS-25', 'type' => 'fixed', 'value' => 5000, 'applies_to' => 'women',
        ])->assertOk()->assertJsonPath('data.type', 'fixed');

        $this->patchJson("/api/admin/essentials/discounts/{$id}/active", ['is_active' => false])
            ->assertOk()->assertJsonPath('data.state', 'off');

        $this->getJson('/api/admin/essentials/discounts')->assertOk()->assertJsonCount(2, 'data');   // + WELCOME10
        $this->deleteJson("/api/admin/essentials/discounts/{$id}")->assertOk();
    }

    public function test_a_used_code_cannot_be_deleted_and_lists_its_orders(): void
    {
        $d = $this->code();
        $order = $this->pay($this->place(['code' => 'SAVE'])[0]);
        Sanctum::actingAs(User::factory()->create(['role' => User::ROLE_ADMIN]));

        $this->deleteJson("/api/admin/essentials/discounts/{$d->id}")->assertUnprocessable();
        $this->getJson("/api/admin/essentials/discounts/{$d->id}/redemptions")->assertOk()
            ->assertJsonPath('data.0.order.reference', $order->reference)
            ->assertJsonPath('data.0.amount', 10800);
    }

    public function test_non_admins_cannot_manage_codes(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $this->getJson('/api/admin/essentials/discounts')->assertForbidden();
        $this->postJson('/api/admin/essentials/discounts', [])->assertForbidden();
    }
}
