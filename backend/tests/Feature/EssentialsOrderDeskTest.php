<?php

namespace Tests\Feature;

use App\Mail\EssentialsOrderEmail;
use App\Models\EssentialsOrder;
use App\Models\EssentialsPickupPoint;
use App\Models\EssentialsSetting;
use App\Models\EssentialsVariant;
use App\Models\User;
use Database\Seeders\EssentialsCatalogueSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;
use Tests\Feature\Concerns\EssentialsOrderHelpers;
use Tests\TestCase;

/**
 * Koje Essentials phase 3: the admin order desk and the order emails.
 */
class EssentialsOrderDeskTest extends TestCase
{
    use EssentialsOrderHelpers, RefreshDatabase;

    protected User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(EssentialsCatalogueSeeder::class);
        $this->fakeGateway();
        Mail::fake();
        EssentialsSetting::put(['orders_email' => 'orders@koje.test']);
        $this->admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
    }

    /** Place and pay an order; returns it fresh. */
    protected function paid(array $extra = []): EssentialsOrder
    {
        [$order, $ref] = $this->place($extra);
        $this->postJson('/api/essentials/checkout/verify', ['reference' => $ref])->assertOk();

        return $order->fresh();
    }

    protected function move(EssentialsOrder $order, string $status, array $extra = [])
    {
        Sanctum::actingAs($this->admin);

        return $this->postJson("/api/admin/essentials/orders/{$order->reference}/status", ['status' => $status, ...$extra]);
    }

    protected function assertSentOnce(string $type, string $to): void
    {
        Mail::assertQueued(EssentialsOrderEmail::class, fn ($m) => $m->type === $type && $m->hasTo($to));
        $this->assertSame(1, Mail::queued(EssentialsOrderEmail::class, fn ($m) => $m->type === $type)->count(), "{$type} sent more than once");
    }

    public function test_payment_sends_the_receipt_and_the_staff_email_once(): void
    {
        [$order, $ref] = $this->place();

        $this->postJson('/api/essentials/checkout/verify', ['reference' => $ref])->assertOk();
        $this->postJson('/api/webhooks/payments', ['data' => ['reference' => $ref]])->assertOk();
        $this->postJson('/api/essentials/checkout/verify', ['reference' => $ref])->assertOk();

        $this->assertSentOnce('confirmed', 'ada@example.com');
        $this->assertSentOnce('new_order', 'orders@koje.test');
        $this->assertSame(2, $order->fresh()->items()->where('qty_taken', '>', 0)->count());
    }

    public function test_no_email_before_payment(): void
    {
        $this->place();

        Mail::assertNothingQueued();
    }

    public function test_delivery_order_moves_to_delivered_with_each_email(): void
    {
        $order = $this->paid();

        $this->move($order, 'packed')->assertOk()->assertJsonPath('data.status', 'packed');
        $this->move($order, 'shipped')->assertOk();
        $this->move($order, 'delivered', ['note' => 'Left with the gateman.'])
            ->assertOk()
            ->assertJsonPath('data.status', 'delivered')
            ->assertJsonPath('data.next.0.status', 'refunded');

        $order->refresh();
        $this->assertNotNull($order->packed_at);
        $this->assertNotNull($order->dispatched_at);
        $this->assertNotNull($order->completed_at);
        $this->assertSentOnce('shipped', 'ada@example.com');
        $this->assertSentOnce('completed', 'ada@example.com');
        Mail::assertNotQueued(EssentialsOrderEmail::class, fn ($m) => $m->type === 'ready');

        $history = $order->events()->pluck('to_status')->all();
        $this->assertSame(['pending_payment', 'paid', 'packed', 'shipped', 'delivered'], $history);
        $this->assertSame($this->admin->id, $order->events()->reorder('id', 'desc')->value('user_id'));
        $this->assertSame('Left with the gateman.', $order->events()->reorder('id', 'desc')->value('note'));
    }

    public function test_pickup_order_goes_ready_then_collected(): void
    {
        $order = $this->paid(['method' => 'pickup', 'zone_id' => null, 'pickup_id' => EssentialsPickupPoint::first()->id]);

        $this->move($order, 'packed')->assertOk()
            ->assertJsonPath('data.next', fn ($next) => collect($next)->pluck('status')->contains('ready')
                && ! collect($next)->pluck('status')->contains('shipped'));
        $this->move($order, 'shipped')->assertUnprocessable()->assertJsonValidationErrors('status');
        $this->move($order, 'ready')->assertOk();
        $this->move($order, 'collected')->assertOk();

        $this->assertSentOnce('ready', 'ada@example.com');
        $this->assertSentOnce('completed', 'ada@example.com');
    }

    public function test_moves_that_make_no_sense_are_refused(): void
    {
        $order = $this->paid();

        $this->move($order, 'delivered')->assertUnprocessable();
        $this->move($order, 'pending_payment')->assertUnprocessable();

        $this->move($order, 'packed')->assertOk();
        $this->move($order, 'shipped')->assertOk();
        $this->move($order, 'paid')->assertUnprocessable();

        $this->move($order, 'refunded')->assertOk();
        $this->move($order, 'packed')->assertUnprocessable();
        $this->assertSame('refunded', $order->fresh()->status);
    }

    public function test_moving_back_and_forth_does_not_resend_emails(): void
    {
        $order = $this->paid();

        $this->move($order, 'packed')->assertOk();
        $this->move($order, 'shipped')->assertOk();
        $this->move($order, 'packed')->assertOk();   // undo a slip
        $this->move($order, 'shipped')->assertOk();

        $this->assertSentOnce('shipped', 'ada@example.com');
    }

    public function test_cancel_puts_stock_back_once(): void
    {
        $order = $this->paid();
        $this->assertSame(4, $this->stock('navy-panel-kaftan', 'M'));

        $this->move($order, 'cancelled', ['note' => 'Customer changed their mind.'])->assertOk();

        $this->assertSame(6, $this->stock('navy-panel-kaftan', 'M'));
        $this->assertNotNull($order->fresh()->cancelled_at);
        $this->assertSame(0, (int) $order->items()->sum('qty_taken'));
        $this->assertStringContainsString('put back in stock', $order->events()->reorder('id', 'desc')->value('note'));
    }

    public function test_refund_can_leave_stock_alone(): void
    {
        $order = $this->paid();

        $this->move($order, 'refunded', ['restock' => false])->assertOk();

        $this->assertSame(4, $this->stock('navy-panel-kaftan', 'M'));
        $this->assertNotNull($order->fresh()->refunded_at);
    }

    public function test_short_lines_only_put_back_what_was_taken(): void
    {
        [$order, $ref] = $this->place();   // wants 2 navy M
        EssentialsVariant::whereHas('product', fn ($q) => $q->where('slug', 'navy-panel-kaftan'))
            ->where('size', 'M')->update(['stock' => 1]);   // someone else bought the rest meanwhile
        $this->postJson('/api/essentials/checkout/verify', ['reference' => $ref])->assertOk();
        $this->assertTrue($order->fresh()->needs_attention);
        $this->assertSame(0, $this->stock('navy-panel-kaftan', 'M'));

        $this->move($order, 'cancelled')->assertOk();

        $this->assertSame(1, $this->stock('navy-panel-kaftan', 'M'));
    }

    public function test_staff_can_resolve_needs_attention_and_save_notes(): void
    {
        $order = $this->paid();
        $order->update(['needs_attention' => true, 'attention_note' => 'Short one.']);
        Sanctum::actingAs($this->admin);

        $this->postJson("/api/admin/essentials/orders/{$order->reference}/resolve", ['note' => 'Swapped for size L.'])
            ->assertOk()
            ->assertJsonPath('data.needs_attention', false);
        $this->patchJson("/api/admin/essentials/orders/{$order->reference}", ['admin_notes' => 'Call before 5pm.'])
            ->assertOk()
            ->assertJsonPath('data.admin_notes', 'Call before 5pm.');

        $this->assertStringContainsString('Swapped for size L.', $order->events()->reorder('id', 'desc')->value('note'));
    }

    public function test_list_filters_and_shows_details(): void
    {
        $paid = $this->paid();
        [$unpaid] = $this->place(['email' => 'later@example.com', 'name' => 'Bola Ade']);
        Sanctum::actingAs($this->admin);

        $this->getJson('/api/admin/essentials/orders')->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('counts.paid', 1)
            ->assertJsonPath('counts.pending_payment', 1);
        $this->getJson('/api/admin/essentials/orders?status=paid')->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.reference', $paid->reference)
            ->assertJsonPath('data.0.qty_count', 3);
        $this->getJson('/api/admin/essentials/orders?search=Bola')->assertOk()
            ->assertJsonPath('data.0.reference', $unpaid->reference);

        $this->getJson("/api/admin/essentials/orders/{$paid->reference}")->assertOk()
            ->assertJsonCount(2, 'data.items')
            ->assertJsonCount(2, 'data.events')
            ->assertJsonPath('data.payments.0.status', 'success')
            ->assertJsonPath('data.emails_sent.confirmed', fn ($v) => is_string($v));
    }

    public function test_csv_export_has_one_row_per_item(): void
    {
        $order = $this->paid();
        Sanctum::actingAs($this->admin);

        $csv = $this->get('/api/admin/essentials/orders/export?status=paid')->assertOk()->streamedContent();
        $rows = array_map('str_getcsv', array_filter(explode("\n", trim($csv))));

        $this->assertSame('Order', $rows[0][0]);
        $this->assertCount(3, $rows);
        $this->assertSame($order->reference, $rows[1][0]);
        $this->assertSame('111500', $rows[1][21]);   // order total on the first line
        $this->assertSame('', $rows[2][21]);           // not repeated
    }

    public function test_settings_set_where_staff_emails_go(): void
    {
        Sanctum::actingAs($this->admin);
        $this->putJson('/api/admin/essentials/settings', ['orders_email' => 'not-an-email'])->assertUnprocessable();
        $this->putJson('/api/admin/essentials/settings', ['orders_email' => 'shop@koje.test'])
            ->assertOk()
            ->assertJsonPath('data.orders_email', 'shop@koje.test');

        $this->paid();

        $this->assertSentOnce('new_order', 'shop@koje.test');
    }

    public function test_emails_render(): void
    {
        $order = $this->paid();

        foreach (array_keys(EssentialsOrderEmail::TYPES) as $type) {
            $html = (new EssentialsOrderEmail($order, $type))->render();
            $this->assertStringContainsString($order->reference, $html);
        }
        $this->assertStringContainsString('₦111,500', (new EssentialsOrderEmail($order, 'confirmed'))->render());
    }

    public function test_non_admins_cannot_use_the_order_desk(): void
    {
        $order = $this->paid();
        Sanctum::actingAs(User::factory()->create());

        $this->getJson('/api/admin/essentials/orders')->assertForbidden();
        $this->getJson("/api/admin/essentials/orders/{$order->reference}")->assertForbidden();
        $this->postJson("/api/admin/essentials/orders/{$order->reference}/status", ['status' => 'packed'])->assertForbidden();
        $this->get('/api/admin/essentials/orders/export')->assertForbidden();
        $this->getJson('/api/admin/essentials/settings')->assertForbidden();
    }
}
