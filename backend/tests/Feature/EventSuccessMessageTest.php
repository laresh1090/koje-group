<?php

namespace Tests\Feature;

use App\Models\Event;
use App\Models\PopupVendor;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * The pop-up shown after someone registers is set per event: one message for
 * guests, one for vendors on a pop-up market.
 */
class EventSuccessMessageTest extends TestCase
{
    use RefreshDatabase;

    private function event(array $attributes = []): Event
    {
        return Event::create(array_merge([
            'title' => 'Summer Market',
            'starts_at' => now()->addMonth(),
            'is_published' => true,
        ], $attributes));
    }

    public function test_an_admin_can_set_both_messages(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => User::ROLE_ADMIN]));
        $event = $this->event(['event_type' => Event::TYPE_POPUP]);

        $this->putJson("/api/admin/events/{$event->slug}", [
            'registration_success_title' => 'See you there!',
            'registration_success_body' => 'Doors open at 10am.',
            'vendor_success_title' => 'Thanks, vendor!',
            'vendor_success_body' => 'We review every brand.',
        ])->assertOk()
            ->assertJsonPath('data.registration_success_title', 'See you there!')
            ->assertJsonPath('data.vendor_success_title', 'Thanks, vendor!');

        $this->getJson("/api/events/{$event->slug}")
            ->assertOk()
            ->assertJsonPath('data.registration_success_title', 'See you there!')
            ->assertJsonPath('data.registration_success_body', 'Doors open at 10am.')
            ->assertJsonPath('data.vendor_success_body', 'We review every brand.');
    }

    public function test_a_blank_message_falls_back_to_the_form_wording(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => User::ROLE_ADMIN]));
        $event = $this->event(['registration_success_title' => 'Old heading']);

        $this->putJson("/api/admin/events/{$event->slug}", [
            'registration_success_title' => null,
        ])->assertOk()
            ->assertJsonPath('data.registration_success_title', null);
    }

    public function test_messages_are_length_checked(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => User::ROLE_ADMIN]));
        $event = $this->event();

        $this->putJson("/api/admin/events/{$event->slug}", [
            'registration_success_title' => str_repeat('x', 256),
            'registration_success_body' => str_repeat('x', 2001),
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['registration_success_title', 'registration_success_body']);
    }

    public function test_a_normal_user_cannot_change_the_message(): void
    {
        Sanctum::actingAs(User::factory()->create());
        $event = $this->event();

        $this->putJson("/api/admin/events/{$event->slug}", [
            'registration_success_title' => 'Hacked',
        ])->assertForbidden();
    }

    public function test_the_admin_event_list_carries_vendor_counts(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => User::ROLE_ADMIN]));
        $event = $this->event(['event_type' => Event::TYPE_POPUP]);

        PopupVendor::create(['event_id' => $event->id, 'brand_name' => 'A', 'email' => 'a@example.com']);
        PopupVendor::create(['event_id' => $event->id, 'brand_name' => 'B', 'email' => 'b@example.com'])
            ->forceFill(['paid_at' => now()])->save();
        PopupVendor::create(['event_id' => $event->id, 'brand_name' => 'C', 'email' => 'c@example.com'])
            ->forceFill(['is_selected' => false])->save();

        $row = collect($this->getJson('/api/admin/events?type=popup')->assertOk()->json('data'))
            ->firstWhere('id', $event->id);

        $this->assertSame(2, $row['selected_vendors_count']);
        $this->assertSame(1, $row['paid_vendors_count']);
        $this->assertSame(0, $row['popup_vendor_applications_count']);
    }
}
