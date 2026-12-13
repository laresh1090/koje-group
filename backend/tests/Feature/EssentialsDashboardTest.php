<?php

namespace Tests\Feature;

use App\Http\Controllers\Api\EssentialsCheckoutController;
use App\Models\EssentialsDiscount;
use App\Models\EssentialsOrder;
use App\Models\EssentialsProduct;
use App\Models\EssentialsVariant;
use App\Models\User;
use Database\Seeders\EssentialsCatalogueSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;
use Tests\Feature\Concerns\EssentialsOrderHelpers;
use Tests\TestCase;

/**
 * Koje Essentials phase 5: dashboard numbers, low stock, the extra store
 * settings and the brake on guessing discount codes.
 */
class EssentialsDashboardTest extends TestCase
{
    use EssentialsOrderHelpers, RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(EssentialsCatalogueSeeder::class);
        $this->fakeGateway();
        Mail::fake();
    }

    protected function admin(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => User::ROLE_ADMIN]));
    }

    protected function paid(array $extra = []): EssentialsOrder
    {
        [$order, $ref] = $this->place($extra);
        $this->postJson('/api/essentials/checkout/verify', ['reference' => $ref])->assertOk();

        return $order->fresh();
    }

    public function test_dashboard_counts_paid_orders_and_confirmed_money_only(): void
    {
        $order = $this->paid();   // ₦111,500
        $this->place();           // started, never paid: not counted

        $this->admin();
        $this->getJson('/api/admin/essentials/dashboard')->assertOk()
            ->assertJsonPath('data.today.orders', 1)
            ->assertJsonPath('data.today.total', 111500)
            ->assertJsonPath('data.month.total', 111500)
            ->assertJsonPath('data.to_pack', 1)
            ->assertJsonPath('data.attention', 0);

        // A refunded order no longer counts as money in.
        $this->postJson("/api/admin/essentials/orders/{$order->reference}/status", ['status' => 'refunded'])->assertOk();
        $this->getJson('/api/admin/essentials/dashboard')
            ->assertJsonPath('data.month.total', 0)
            ->assertJsonPath('data.to_pack', 0);
    }

    public function test_low_stock_follows_the_store_setting(): void
    {
        EssentialsVariant::query()->update(['stock' => 10]);
        $kaftan = EssentialsProduct::where('slug', 'navy-panel-kaftan')->first();
        $kaftan->variants()->where('size', 'M')->update(['stock' => 2]);
        $kaftan->variants()->where('size', 'L')->update(['stock' => 0]);

        // A hidden product running out is not on the list.
        $hidden = EssentialsProduct::where('slug', '!=', 'navy-panel-kaftan')->first();
        $hidden->update(['is_published' => false]);
        $hidden->variants()->limit(1)->update(['stock' => 0]);

        $this->admin();
        $this->getJson('/api/admin/essentials/dashboard')
            ->assertJsonPath('data.low_stock_threshold', 3)
            ->assertJsonPath('data.low_stock.out', 1)
            ->assertJsonPath('data.low_stock.low', 1)
            ->assertJsonPath('data.low_stock.items.0.slug', 'navy-panel-kaftan')
            ->assertJsonPath('data.low_stock.items.0.size', 'L')
            ->assertJsonPath('data.low_stock.items.0.stock', 0)
            ->assertJsonPath('data.low_stock.items.1.size', 'M');

        $this->putJson('/api/admin/essentials/settings', ['low_stock_threshold' => 1])->assertOk()
            ->assertJsonPath('data.low_stock_threshold', 1);

        $this->getJson('/api/admin/essentials/dashboard')->assertJsonPath('data.low_stock.low', 0);
        $this->getJson('/api/admin/essentials/products?stock=low')->assertJsonCount(0, 'data');

        $this->putJson('/api/admin/essentials/settings', ['low_stock_threshold' => 2]);
        $this->getJson('/api/admin/essentials/products?stock=low')->assertJsonCount(1, 'data');
    }

    public function test_settings_are_checked(): void
    {
        $this->admin();

        $this->getJson('/api/admin/essentials/settings')->assertOk()
            ->assertJsonPath('data.low_stock_threshold', 3)
            ->assertJsonPath('data.abandon_after_hours', 24);

        $this->putJson('/api/admin/essentials/settings', ['low_stock_threshold' => -1, 'abandon_after_hours' => 0])
            ->assertJsonValidationErrors(['low_stock_threshold', 'abandon_after_hours']);

        // Saving one setting leaves the others alone.
        $this->putJson('/api/admin/essentials/settings', ['orders_email' => 'shop@example.com', 'abandon_after_hours' => 48])->assertOk();
        $this->putJson('/api/admin/essentials/settings', ['orders_email' => 'shop@example.com'])->assertOk()
            ->assertJsonPath('data.abandon_after_hours', 48)
            ->assertJsonPath('data.low_stock_threshold', 3);
    }

    public function test_unpaid_orders_are_cancelled_after_the_saved_hours(): void
    {
        [$order] = $this->place();
        EssentialsOrder::whereKey($order->id)->update(['created_at' => now()->subHours(30)]);

        $this->admin();
        $this->putJson('/api/admin/essentials/settings', ['abandon_after_hours' => 48])->assertOk();

        $this->artisan('essentials:cancel-unpaid');
        $this->assertSame(EssentialsOrder::STATUS_PENDING, $order->fresh()->status);

        $this->putJson('/api/admin/essentials/settings', ['abandon_after_hours' => 24])->assertOk();
        $this->artisan('essentials:cancel-unpaid');
        $this->assertSame(EssentialsOrder::STATUS_CANCELLED, $order->fresh()->status);
    }

    public function test_guessing_codes_is_paused_after_too_many_wrong_ones(): void
    {
        EssentialsDiscount::create(['code' => 'REAL', 'type' => 'percent', 'value' => 10, 'applies_to' => 'all']);
        $quote = fn (string $code) => $this->postJson('/api/essentials/cart/quote', [
            'items' => $this->order()['items'], 'method' => 'delivery', 'zone_id' => $this->zone()->id, 'code' => $code,
        ])->assertOk();

        // The same wrong code again and again counts once.
        foreach (range(1, 15) as $i) {
            $quote('TYPO');
        }
        $quote('REAL')->assertJsonPath('data.discount', 10800);

        foreach (range(2, EssentialsCheckoutController::CODE_GUESSES) as $i) {
            $quote("GUESS{$i}")->assertJsonPath('data.code_error', "That code isn't valid.");
        }

        $quote('REAL')
            ->assertJsonPath('data.discount', 0)
            ->assertJsonPath('data.code_error', 'Too many codes tried. Please wait a few minutes and try again.');
        // A code already tried still answers, so the page doesn't change under them.
        $quote('TYPO')->assertJsonPath('data.code_error', "That code isn't valid.");

        $this->travel(EssentialsCheckoutController::CODE_GUESS_MINUTES + 1)->minutes();
        $quote('REAL')->assertJsonPath('data.discount', 10800);
    }

    public function test_shop_reads_are_rate_limited(): void
    {
        foreach (range(1, 120) as $i) {
            $this->getJson('/api/essentials/products/navy-panel-kaftan')->assertOk();
        }
        $this->getJson('/api/essentials/catalogue')->assertTooManyRequests();
    }

    public function test_only_admins_see_the_dashboard(): void
    {
        $this->getJson('/api/admin/essentials/dashboard')->assertUnauthorized();
        Sanctum::actingAs(User::factory()->create());
        $this->getJson('/api/admin/essentials/dashboard')->assertForbidden();
    }
}
