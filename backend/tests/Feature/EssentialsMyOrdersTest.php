<?php

namespace Tests\Feature;

use App\Http\Controllers\Api\EssentialsOrdersController;
use App\Mail\EssentialsLinkOrders;
use App\Models\EssentialsOrder;
use App\Models\User;
use Database\Seeders\EssentialsCatalogueSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;
use Tests\Feature\Concerns\EssentialsOrderHelpers;
use Tests\TestCase;

/**
 * Koje Essentials phase 4: guest tracking, My Orders, linking guest orders.
 */
class EssentialsMyOrdersTest extends TestCase
{
    use EssentialsOrderHelpers, RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(EssentialsCatalogueSeeder::class);
        $this->fakeGateway();
        Mail::fake();
    }

    protected function paid(array $extra = []): EssentialsOrder
    {
        [$order, $ref] = $this->place($extra);
        $this->postJson('/api/essentials/checkout/verify', ['reference' => $ref])->assertOk();

        return $order->fresh();
    }

    /** Ask for the link, and return the URL from the email. */
    protected function linkUrl(User $user): string
    {
        Sanctum::actingAs($user);
        $this->postJson('/api/essentials/my-orders/link-request')->assertOk();

        $url = null;
        Mail::assertQueued(EssentialsLinkOrders::class, function ($m) use (&$url, $user) {
            $url = $m->url;

            return $m->hasTo($user->email);
        });

        return $url;
    }

    public function test_tracking_needs_both_the_number_and_the_email(): void
    {
        $order = $this->paid();

        $this->postJson('/api/essentials/orders/track', ['reference' => strtolower($order->reference), 'email' => ' ADA@example.com '])
            ->assertOk()
            ->assertJsonPath('data.reference', $order->reference)
            ->assertJsonPath('data.status', 'paid')
            ->assertJsonCount(2, 'data.items')
            ->assertJsonPath('data.city', 'Ikeja');

        $this->postJson('/api/essentials/orders/track', ['reference' => $order->reference, 'email' => 'someone@example.com'])->assertNotFound();
        $this->postJson('/api/essentials/orders/track', ['reference' => 'KE-ZZZZZZ', 'email' => 'ada@example.com'])->assertNotFound();
    }

    public function test_tracking_never_shows_the_address_or_phone(): void
    {
        $order = $this->paid();

        $data = $this->postJson('/api/essentials/orders/track', ['reference' => $order->reference, 'email' => 'ada@example.com'])->json('data');

        foreach (['address', 'phone', 'landmark', 'name'] as $key) {
            $this->assertArrayNotHasKey($key, $data);
        }
        $this->assertStringNotContainsString('Allen Avenue', json_encode($data));
        $this->assertStringNotContainsString('08012345678', json_encode($data));
    }

    public function test_unpaid_orders_cannot_be_tracked(): void
    {
        [$order] = $this->place();

        $this->postJson('/api/essentials/orders/track', ['reference' => $order->reference, 'email' => 'ada@example.com'])->assertNotFound();
    }

    public function test_tracking_is_rate_limited(): void
    {
        foreach (range(1, 6) as $i) {
            $this->postJson('/api/essentials/orders/track', ['reference' => "KE-AAAAA{$i}", 'email' => 'x@example.com'])->assertNotFound();
        }
        $this->postJson('/api/essentials/orders/track', ['reference' => 'KE-AAAAA7', 'email' => 'x@example.com'])->assertTooManyRequests();
    }

    public function test_my_orders_lists_only_my_paid_orders(): void
    {
        $me = User::factory()->create(['email' => 'ada@example.com']);
        Sanctum::actingAs($me);
        $mine = $this->paid();
        $this->place();   // mine but never paid

        $other = User::factory()->create();
        Sanctum::actingAs($other);
        $this->paid(['email' => $other->email]);

        Sanctum::actingAs($me);
        $this->getJson('/api/essentials/my-orders')->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.reference', $mine->reference)
            ->assertJsonPath('data.0.address', '1 Allen Avenue')   // full form for the owner
            ->assertJsonPath('unlinked', 0);
    }

    public function test_signing_up_with_someone_elses_email_does_not_show_their_orders(): void
    {
        $this->paid();   // guest order by ada@example.com

        $impostor = User::factory()->create(['email' => 'ada@example.com']);
        Sanctum::actingAs($impostor);

        $this->getJson('/api/essentials/my-orders')->assertOk()
            ->assertJsonCount(0, 'data')
            ->assertJsonPath('unlinked', 1);   // offered the email link, nothing more
    }

    public function test_the_emailed_link_adds_guest_orders_once(): void
    {
        $guest = $this->paid();
        $user = User::factory()->create(['email' => 'ada@example.com']);

        $url = $this->linkUrl($user);
        $this->get($url)->assertRedirectContains('/koje-essentials/account?linked=1');
        $this->assertSame($user->id, $guest->fresh()->user_id);

        Sanctum::actingAs($user);
        $this->getJson('/api/essentials/my-orders')->assertJsonCount(1, 'data')->assertJsonPath('unlinked', 0);

        // A second guest order later (signed out): the old link no longer works.
        $this->app['auth']->forgetGuards();
        $later = $this->paid();
        $this->get($url)->assertRedirectContains('link=expired');
        $this->assertNull($later->fresh()->user_id);
    }

    public function test_link_expires_and_cannot_be_tampered_with(): void
    {
        $guest = $this->paid();
        $user = User::factory()->create(['email' => 'ada@example.com']);
        $url = $this->linkUrl($user);

        $this->get(str_replace('user='.$user->id, 'user=999', $url))->assertRedirectContains('link=expired');

        $this->travel(EssentialsOrdersController::LINK_HOURS + 1)->hours();
        $this->get($url)->assertRedirectContains('link=expired');
        $this->assertNull($guest->fresh()->user_id);
    }

    public function test_link_only_adds_that_emails_orders(): void
    {
        $ada = $this->paid();
        $bola = $this->paid(['email' => 'bola@example.com']);
        $user = User::factory()->create(['email' => 'ada@example.com']);

        $this->get($this->linkUrl($user))->assertRedirect();

        $this->assertSame($user->id, $ada->fresh()->user_id);
        $this->assertNull($bola->fresh()->user_id);
    }

    public function test_link_is_refused_when_the_account_email_changed(): void
    {
        $this->paid();
        $user = User::factory()->create(['email' => 'ada@example.com']);
        $url = $this->linkUrl($user);
        $user->update(['email' => 'new@example.com']);

        $this->get($url)->assertRedirectContains('link=expired');
    }

    public function test_no_link_when_there_is_nothing_to_add(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $this->postJson('/api/essentials/my-orders/link-request')->assertUnprocessable();
        Mail::assertNothingQueued();
    }

    public function test_my_orders_needs_sign_in(): void
    {
        $this->getJson('/api/essentials/my-orders')->assertUnauthorized();
        $this->postJson('/api/essentials/my-orders/link-request')->assertUnauthorized();
    }
}
