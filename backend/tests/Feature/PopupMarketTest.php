<?php

namespace Tests\Feature;

use App\Models\Event;
use App\Models\FormDefinition;
use App\Models\FormField;
use App\Models\Payment;
use App\Models\PopupVendor;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Editable registration form, pop-up market vendors, per-vendor fees, and the
 * per-event vendor payment page.
 */
class PopupMarketTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
    }

    protected function event(array $attributes = []): Event
    {
        return Event::create(array_merge([
            'title' => 'Pop Up Market',
            'starts_at' => now()->addMonth(),
            'ends_at' => now()->addMonth()->addHours(8),
            'is_published' => true,
            'event_type' => Event::TYPE_POPUP,
        ], $attributes));
    }

    protected function admin(): User
    {
        $admin = User::factory()->create(['role' => 'admin']);
        Sanctum::actingAs($admin);

        return $admin;
    }

    protected function registerVendor(Event $event, string $brand = 'Ada Candles', string $email = 'ada@example.com')
    {
        return $this->postJson("/api/events/{$event->slug}/forms/popup_vendor/submit", [
            'brand_name' => $brand,
            'name' => 'Ada Obi',
            'email' => $email,
            'phone' => '08000000000',
            'products' => 'Candles',
        ]);
    }

    public function test_registration_uses_the_editable_form_and_keeps_the_answers(): void
    {
        $event = $this->event(['event_type' => Event::TYPE_NORMAL]);

        // The admin adds a required question.
        $form = FormDefinition::where('key', FormDefinition::KEY_EVENT_REGISTRATION)->firstOrFail();
        $form->fields()->create([
            'slug' => 'company', 'label' => 'Company', 'type' => FormField::TYPE_TEXT,
            'step' => 1, 'position' => 9, 'is_required' => true,
        ]);

        $this->postJson("/api/events/{$event->slug}/register", [
            'name' => 'Guest One', 'email' => 'guest@example.com',
        ])->assertStatus(422)->assertJsonValidationErrors('company');

        $this->postJson("/api/events/{$event->slug}/register", [
            'name' => 'Guest One', 'email' => 'Guest@Example.com', 'phone' => '0801', 'company' => 'Acme',
        ])->assertCreated();

        $registration = $event->registrations()->firstOrFail();
        $this->assertSame('guest@example.com', $registration->email);
        $this->assertSame('0801', $registration->phone);
        $this->assertNotNull($registration->form_submission_id);
        $this->assertSame('Acme', $registration->submission->answers->firstWhere('field_slug', 'company')->value);

        // Duplicate email is still refused.
        $this->postJson("/api/events/{$event->slug}/register", [
            'name' => 'Guest One', 'email' => 'guest@example.com', 'company' => 'Acme',
        ])->assertStatus(422)->assertJsonValidationErrors('email');
    }

    public function test_registration_form_cannot_be_submitted_through_the_generic_endpoints(): void
    {
        $event = $this->event();

        $this->postJson('/api/forms/event_registration/submit', ['name' => 'X', 'email' => 'x@example.com'])
            ->assertNotFound();
        $this->postJson("/api/events/{$event->slug}/forms/event_registration/submit", ['name' => 'X', 'email' => 'x@example.com'])
            ->assertStatus(422);
    }

    public function test_vendor_form_is_only_open_on_popup_events(): void
    {
        $this->registerVendor($this->event(['title' => 'Normal', 'event_type' => Event::TYPE_NORMAL]))
            ->assertStatus(422);

        $this->registerVendor($this->event(['vendor_registrations_closed' => true]))
            ->assertStatus(422);

        $this->registerVendor($this->event(['title' => 'Open']))->assertCreated();
    }

    public function test_vendor_registration_closes_automatically_at_its_closing_time(): void
    {
        $this->registerVendor($this->event(['title' => 'Past close', 'vendor_registration_closes_at' => now()->subHour()]))
            ->assertStatus(422);

        $this->registerVendor($this->event(['title' => 'Future close', 'vendor_registration_closes_at' => now()->addDay()]))
            ->assertCreated();
    }

    public function test_only_currently_selected_vendors_can_pay(): void
    {
        config()->set('services.paystack.secret', 'sk_test_fake');
        Http::fake([
            'api.paystack.co/transaction/initialize' => Http::response([
                'status' => true,
                'data' => ['authorization_url' => 'https://checkout.paystack.com/x', 'reference' => 'ps_ref_1'],
            ]),
        ]);

        $event = $this->event();
        $submissionId = $this->registerVendor($event)->assertCreated()->json('data.id');

        // Not selected yet.
        $this->postJson("/api/events/{$event->slug}/vendor-payment", [
            'brand_name' => 'Ada Candles', 'email' => 'ada@example.com',
        ])->assertStatus(422)->assertJsonValidationErrors('brand_name');

        // The fee is set at the moment of selecting.
        $this->admin();
        $vendorId = $this->postJson("/api/admin/events/{$event->slug}/popup-vendors", [
            'form_submission_id' => $submissionId,
            'fee' => 25000,
        ])->assertCreated()->assertJsonPath('data.fee', 25000)->json('data.id');

        // Brand matching ignores case and extra spaces; email must match too.
        $this->postJson("/api/events/{$event->slug}/vendor-payment", [
            'brand_name' => '  ada   CANDLES ', 'email' => 'ADA@example.com',
        ])->assertCreated()->assertJsonPath('data.status', 'redirect');

        $this->postJson("/api/events/{$event->slug}/vendor-payment", [
            'brand_name' => 'Ada Candles', 'email' => 'someone@else.com',
        ])->assertStatus(422);

        $payment = Payment::firstOrFail();
        $this->assertSame(25000.0, (float) $payment->amount);
        $this->assertSame(PopupVendor::class, $payment->payable_type);

        // Unselecting takes effect immediately.
        $this->patchJson("/api/admin/popup-vendors/{$vendorId}", ['is_selected' => false])->assertOk();
        $this->postJson("/api/events/{$event->slug}/vendor-payment", [
            'brand_name' => 'Ada Candles', 'email' => 'ada@example.com',
        ])->assertStatus(422);
    }

    public function test_every_selected_vendor_pays_the_events_vendor_fee(): void
    {
        config()->set('services.paystack.secret', 'sk_test_fake');
        Http::fake([
            'api.paystack.co/transaction/initialize' => Http::response([
                'status' => true,
                'data' => ['authorization_url' => 'https://checkout.paystack.com/x', 'reference' => 'ps_ref_1'],
            ]),
        ]);

        $event = $this->event();
        $submissionId = $this->registerVendor($event)->assertCreated()->json('data.id');

        $this->admin();
        // Set once on the event, then vendors are selected with no fee of their own.
        $this->putJson("/api/admin/events/{$event->slug}", ['vendor_fee' => 20000])
            ->assertOk()->assertJsonPath('data.vendor_fee', 20000);
        $this->postJson("/api/admin/events/{$event->slug}/popup-vendors", [
            'form_submission_id' => $submissionId,
        ])->assertCreated()->assertJsonPath('data.amount_due', 20000);

        // Editing the event fee re-prices every vendor who has not paid yet.
        $this->putJson("/api/admin/events/{$event->slug}", ['vendor_fee' => 30000])->assertOk();

        $this->postJson("/api/events/{$event->slug}/vendor-payment", [
            'brand_name' => 'Ada Candles', 'email' => 'ada@example.com',
        ])->assertCreated();

        $this->assertSame(30000.0, (float) Payment::firstOrFail()->amount);
    }

    public function test_verified_payment_marks_the_vendor_paid(): void
    {
        config()->set('services.paystack.secret', 'sk_test_fake');
        Http::fake([
            'api.paystack.co/transaction/initialize' => Http::response([
                'status' => true,
                'data' => ['authorization_url' => 'https://checkout.paystack.com/x', 'reference' => 'ps_ref_1'],
            ]),
            'api.paystack.co/transaction/verify/*' => Http::response([
                'status' => true,
                'data' => [
                    'status' => 'success', 'amount' => 2500000, 'currency' => 'NGN',
                    'reference' => 'ps_ref_1', 'channel' => 'card', 'paid_at' => now()->toIso8601String(),
                ],
            ]),
        ]);

        $event = $this->event();
        $vendor = PopupVendor::create([
            'event_id' => $event->id, 'brand_name' => 'Ada Candles', 'email' => 'ada@example.com', 'fee' => 25000,
        ]);

        $this->postJson("/api/events/{$event->slug}/vendor-payment", [
            'brand_name' => 'Ada Candles', 'email' => 'ada@example.com',
        ])->assertCreated();

        $this->postJson("/api/events/{$event->slug}/vendor-payment/verify", ['reference' => 'ps_ref_1'])
            ->assertOk()->assertJsonPath('data.paid', true);

        $this->assertNotNull($vendor->fresh()->paid_at);

        // Paying again is not offered.
        $this->postJson("/api/events/{$event->slug}/vendor-payment", [
            'brand_name' => 'Ada Candles', 'email' => 'ada@example.com',
        ])->assertOk()->assertJsonPath('data.status', 'already_paid');

        // And a paid vendor cannot be deleted.
        $this->admin();
        $this->deleteJson("/api/admin/popup-vendors/{$vendor->id}")->assertStatus(422);
    }

    public function test_vendor_with_no_fee_is_told_there_is_nothing_to_pay(): void
    {
        $event = $this->event();
        PopupVendor::create(['event_id' => $event->id, 'brand_name' => 'Ada', 'email' => 'ada@example.com']);

        $this->postJson("/api/events/{$event->slug}/vendor-payment", [
            'brand_name' => 'Ada', 'email' => 'ada@example.com',
        ])->assertOk()->assertJsonPath('data.status', 'free');
    }

    public function test_admin_can_create_a_popup_event_and_add_vendors_by_hand(): void
    {
        $this->admin();

        $slug = $this->postJson('/api/admin/events', [
            'title' => 'Market Day',
            'starts_at' => now()->addMonth()->format('Y-m-d H:i'),
            'expectations' => ['Fun'],
            'event_type' => 'popup',
        ])->assertCreated()
            ->assertJsonPath('data.event_type', 'popup')
            ->json('data.slug');

        $id = $this->postJson("/api/admin/events/{$slug}/popup-vendors", [
            'brand_name' => 'Hand Added', 'email' => 'hand@example.com', 'fee' => 10000,
        ])->assertCreated()->json('data.id');

        // The fee can be edited after selecting, and reselecting keeps it.
        $this->patchJson("/api/admin/popup-vendors/{$id}", ['fee' => 15000])
            ->assertOk()->assertJsonPath('data.fee', 15000);
        $this->patchJson("/api/admin/popup-vendors/{$id}", ['is_selected' => false])->assertOk();
        $this->postJson("/api/admin/events/{$slug}/popup-vendors", [
            'brand_name' => 'Hand Added', 'email' => 'hand@example.com',
        ])->assertCreated()->assertJsonPath('data.fee', 15000);

        $this->getJson("/api/admin/events/{$slug}/popup-vendors")
            ->assertOk()
            ->assertJsonCount(1, 'data.vendors')
            ->assertJsonPath('data.vendors.0.brand_name', 'Hand Added');
    }
}
