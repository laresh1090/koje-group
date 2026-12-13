<?php

namespace Tests\Feature;

use App\Models\Event;
use App\Models\FormDefinition;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Each event can carry its own guest registration and vendor form, built in
 * the admin; events without one keep using the default.
 */
class PerEventFormTest extends TestCase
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

    protected function admin(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => User::ROLE_ADMIN]));
    }

    protected function customise(Event $event, string $kind): array
    {
        return $this->postJson("/api/admin/events/{$event->slug}/forms/{$kind}")
            ->assertSuccessful()
            ->json('data');
    }

    public function test_an_event_uses_the_default_form_until_customised(): void
    {
        $event = $this->event();

        $this->getJson("/api/events/{$event->slug}/forms/event_registration")
            ->assertOk()
            ->assertJsonPath('data.key', 'event_registration');
    }

    public function test_customising_copies_the_default_questions(): void
    {
        $this->admin();
        $event = $this->event();
        $default = FormDefinition::where('key', 'event_registration')->firstOrFail();

        $copy = $this->customise($event, 'event_registration');

        $this->assertSame("event_registration-e{$event->id}", $copy['key']);
        $this->assertSame('event_registration', $copy['base_key']);
        $this->assertSame(
            $default->fields()->orderBy('id')->pluck('slug')->sort()->values()->all(),
            collect($copy['fields'])->pluck('slug')->sort()->values()->all()
        );

        // Customising twice returns the same copy.
        $this->assertSame($copy['id'], $this->customise($event, 'event_registration')['id']);

        $this->getJson("/api/events/{$event->slug}/forms/event_registration")
            ->assertJsonPath('data.key', $copy['key']);
    }

    public function test_a_question_added_to_one_event_does_not_touch_the_default_or_other_events(): void
    {
        $this->admin();
        $event = $this->event();
        $other = $this->event(['title' => 'Another Market']);
        $copy = $this->customise($event, 'event_registration');

        $this->postJson("/api/admin/forms/{$copy['key']}/fields", [
            'label' => 'Dietary needs',
            'type' => 'text',
            'step' => 1,
            'is_required' => true,
        ])->assertCreated();

        $this->assertFalse(
            FormDefinition::where('key', 'event_registration')->first()
                ->fields()->where('label', 'Dietary needs')->exists()
        );

        // The other event still registers against the default, without it.
        $this->postJson("/api/events/{$other->slug}/register", [
            'name' => 'Ada Obi',
            'email' => 'ada@example.com',
        ])->assertSuccessful();

        // This event now requires the new question.
        $this->postJson("/api/events/{$event->slug}/register", [
            'name' => 'Ada Obi',
            'email' => 'ada@example.com',
        ])->assertStatus(422);

        $this->postJson("/api/events/{$event->slug}/register", [
            'name' => 'Ada Obi',
            'email' => 'ada@example.com',
            'dietary_needs' => 'None',
        ])->assertSuccessful();
    }

    public function test_vendors_submit_to_the_events_own_vendor_form(): void
    {
        $this->admin();
        $event = $this->event();
        $copy = $this->customise($event, 'popup_vendor');

        $payload = [
            'brand_name' => 'Ada Candles',
            'name' => 'Ada Obi',
            'email' => 'ada@example.com',
            'phone' => '08000000000',
            'products' => 'Candles',
        ];

        $this->postJson("/api/events/{$event->slug}/forms/{$copy['key']}/submit", $payload)
            ->assertCreated();

        // Listed for the admin alongside any default-form registrations.
        $this->getJson("/api/admin/events/{$event->slug}/popup-vendors")
            ->assertOk()
            ->assertJsonCount(1, 'data.applications');

        // Another event cannot accept submissions to this event's copy.
        $other = $this->event(['title' => 'Another Market']);
        $this->postJson("/api/events/{$other->slug}/forms/{$copy['key']}/submit", $payload)
            ->assertStatus(422);
    }

    public function test_an_event_copy_cannot_be_submitted_through_the_general_endpoint(): void
    {
        $this->admin();
        $copy = $this->customise($this->event(), 'event_registration');

        $this->postJson("/api/forms/{$copy['key']}/submit", ['name' => 'A', 'email' => 'a@example.com'])
            ->assertNotFound();
    }

    public function test_reset_returns_to_the_default_only_while_there_are_no_responses(): void
    {
        $this->admin();
        $event = $this->event();
        $this->customise($event, 'event_registration');

        $this->deleteJson("/api/admin/events/{$event->slug}/forms/event_registration")->assertOk();
        $this->getJson("/api/events/{$event->slug}/forms/event_registration")
            ->assertJsonPath('data.key', 'event_registration');

        $this->customise($event, 'event_registration');
        $this->postJson("/api/events/{$event->slug}/register", [
            'name' => 'Ada Obi',
            'email' => 'ada@example.com',
        ])->assertSuccessful();

        $this->deleteJson("/api/admin/events/{$event->slug}/forms/event_registration")->assertStatus(422);
    }

    public function test_questions_composed_before_saving_build_the_events_form(): void
    {
        $this->admin();
        $event = $this->event();

        // Composed in the create wizard: the name question reworded, email
        // left out (a system question — it must come back), one new question.
        $copy = $this->postJson("/api/admin/events/{$event->slug}/forms/event_registration", [
            'fields' => [
                ['slug' => 'name', 'label' => 'Your name', 'type' => 'textarea', 'is_required' => false],
                ['label' => 'T-shirt size', 'type' => 'radio', 'is_required' => true, 'options' => [
                    ['label' => 'Small'], ['label' => 'Large'],
                ]],
            ],
        ])->assertSuccessful()->json('data');

        $fields = collect($copy['fields'])->keyBy('slug');

        // System question: relabelled, but its type is kept.
        $this->assertSame('Your name', $fields['name']['label']);
        $this->assertNotSame('textarea', $fields['name']['type']);
        $this->assertTrue($fields->has('email'));
        $this->assertSame(['small', 'large'], collect($fields['t_shirt_size']['options'])->pluck('value')->all());

        $this->postJson("/api/events/{$event->slug}/register", [
            'name' => 'Ada Obi',
            'email' => 'ada@example.com',
        ])->assertStatus(422);

        $this->postJson("/api/events/{$event->slug}/register", [
            'name' => 'Ada Obi',
            'email' => 'ada@example.com',
            't_shirt_size' => 'large',
        ])->assertSuccessful();
    }

    public function test_the_create_wizard_flow_end_to_end(): void
    {
        $this->admin();

        foreach (['event_registration', 'popup_vendor'] as $kind) {
            // What the composer starts from, turned into the payload exactly as
            // draftToPayload() does, plus one added question.
            $default = $this->getJson("/api/admin/forms/{$kind}")->json('data.fields');
            $drafts[$kind] = [
                ...collect($default)->map(fn ($f) => [
                    'slug' => $f['slug'],
                    'label' => $f['label'],
                    'help_text' => $f['help_text'],
                    'placeholder' => $f['placeholder'],
                    'type' => $f['type'],
                    'step' => $f['step'],
                    'is_required' => $f['is_required'],
                    'allows_other' => $f['allows_other'],
                    'options' => collect($f['options'])->where('is_active', true)
                        ->map(fn ($o) => ['value' => $o['value'], 'label' => $o['label']])->values()->all(),
                ])->all(),
                ['label' => "Extra {$kind}", 'type' => 'text', 'step' => 1, 'is_required' => false, 'allows_other' => false, 'options' => []],
            ];
        }

        $slug = $this->postJson('/api/admin/events', [
            'title' => 'Wizard Market',
            'starts_at' => now()->addMonth()->format('Y-m-d H:i:s'),
            'expectations' => ['Fun'],
            'is_published' => true,
            'event_type' => 'popup',
        ])->assertCreated()->json('data.slug');

        foreach ($drafts as $kind => $fields) {
            $this->postJson("/api/admin/events/{$slug}/forms/{$kind}", ['fields' => $fields])
                ->assertSuccessful();
        }

        // What the admin sees afterwards.
        $rows = collect($this->getJson("/api/admin/events/{$slug}/forms")->json('data'))->keyBy('kind');
        $this->assertTrue($rows['event_registration']['customised']);
        $this->assertTrue($rows['popup_vendor']['customised']);

        // What visitors are shown.
        foreach (['event_registration', 'popup_vendor'] as $kind) {
            $labels = collect($this->getJson("/api/events/{$slug}/forms/{$kind}")->json('data.fields'))->pluck('label');
            $this->assertContains("Extra {$kind}", $labels);
        }
    }

    public function test_the_forms_list_includes_each_forms_questions(): void
    {
        $this->admin();
        $event = $this->event();
        $this->customise($event, 'event_registration');

        $rows = $this->getJson("/api/admin/events/{$event->slug}/forms")->assertOk()->json('data');

        $this->assertNotEmpty($rows[0]['form']['fields']);
    }

    public function test_a_normal_event_only_has_a_guest_form(): void
    {
        $this->admin();
        $event = $this->event(['event_type' => Event::TYPE_NORMAL]);

        $kinds = collect($this->getJson("/api/admin/events/{$event->slug}/forms")->json('data'))->pluck('kind');

        $this->assertSame(['event_registration'], $kinds->all());
    }

    public function test_event_copies_are_not_listed_with_the_default_forms(): void
    {
        $this->admin();
        $this->customise($this->event(), 'event_registration');

        $keys = collect($this->getJson('/api/admin/forms')->json('data'))->pluck('key');

        $this->assertContains('event_registration', $keys);
        $this->assertCount(0, $keys->filter(fn ($k) => str_contains($k, '-e')));
    }
}
