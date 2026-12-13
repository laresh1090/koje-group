<?php

namespace Tests\Feature;

use App\Models\Event;
use App\Models\FormDefinition;
use App\Models\FormField;
use App\Models\FormSubmission;
use App\Models\User;
use Database\Seeders\FormDefinitionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class FormBuilderTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(FormDefinitionSeeder::class);
    }

    protected function admin(): User
    {
        return User::factory()->create(['role' => User::ROLE_ADMIN]);
    }

    protected function form(): FormDefinition
    {
        return FormDefinition::where('key', FormDefinition::KEY_QUESTIONNAIRE)->firstOrFail();
    }

    public function test_the_seeder_is_idempotent(): void
    {
        $before = FormField::count();
        $formsBefore = FormDefinition::count();

        $this->seed(FormDefinitionSeeder::class);

        // Re-seeding adds nothing: it upserts by key and slug, which is what
        // makes it safe to run from a migration against a live database.
        $this->assertSame($before, FormField::count());
        $this->assertSame($formsBefore, FormDefinition::count());

        // The built-in forms the app resolves by fixed key.
        $this->assertEqualsCanonicalizing(
            [
                FormDefinition::KEY_QUESTIONNAIRE,
                FormDefinition::KEY_VOLUNTEER,
                FormDefinition::KEY_PARTNER,
                FormDefinition::KEY_FEEDBACK,
                FormDefinition::KEY_VENDOR_APPLICATION,
                FormDefinition::KEY_EVENT_REGISTRATION,
                FormDefinition::KEY_POPUP_VENDOR,
            ],
            FormDefinition::pluck('key')->all()
        );
    }

    public function test_public_can_read_a_form_definition(): void
    {
        $this->getJson('/api/forms/questionnaire')
            ->assertOk()
            ->assertJsonPath('data.key', 'questionnaire')
            ->assertJsonStructure([
                'data' => ['fields' => [['slug', 'label', 'type', 'step', 'options']]],
            ]);
    }

    public function test_a_response_stores_every_answer_with_its_label(): void
    {
        $this->postJson('/api/forms/questionnaire/submit', [
            'full_name' => 'Ada Lovelace',
            'email' => 'ada@example.com',
            'country' => 'Nigeria',
            'motivations' => ['give_back'],
            'wants_updates' => 'no',
        ])->assertCreated();

        $submission = FormSubmission::with('answers')->firstOrFail();

        // The denormalised columns are what the account linker matches on.
        $this->assertSame('Ada Lovelace', $submission->full_name);
        $this->assertSame('ada@example.com', $submission->email);

        $motivations = $submission->answers->firstWhere('field_slug', 'motivations');
        $this->assertSame('What motivated you to give?', $motivations->field_label);
        $this->assertSame(['give_back'], $motivations->values);
    }

    public function test_the_email_answer_is_normalised_like_the_column(): void
    {
        $this->postJson('/api/forms/questionnaire/submit', [
            'full_name' => 'Bee',
            'email' => 'BEE@Example.COM',
            'country' => 'Ghana',
        ])->assertCreated();

        $submission = FormSubmission::with('answers')->firstOrFail();

        $this->assertSame('bee@example.com', $submission->email);
        // An answer row disagreeing with the column reads as two addresses.
        $this->assertSame(
            'bee@example.com',
            $submission->answers->firstWhere('field_slug', 'email')->value
        );
    }

    public function test_required_questions_are_enforced_from_the_definition(): void
    {
        $this->postJson('/api/forms/questionnaire/submit', [
            'email' => 'x@example.com',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['full_name', 'country']);
    }

    public function test_an_unknown_option_is_rejected(): void
    {
        $this->postJson('/api/forms/questionnaire/submit', [
            'full_name' => 'C',
            'email' => 'c@example.com',
            'country' => 'NG',
            'interests' => ['not_a_real_option'],
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['interests.0']);
    }

    public function test_making_a_question_required_takes_effect_immediately(): void
    {
        $field = $this->form()->fields()->where('slug', 'city')->firstOrFail();

        $this->actingAs($this->admin())
            ->putJson("/api/admin/form-fields/{$field->id}", [
                'label' => $field->label,
                'type' => $field->type,
                'step' => $field->step,
                'is_required' => true,
                'allows_other' => false,
            ])->assertOk();

        // No deploy, no code change — the rule comes from the definition.
        $this->postJson('/api/forms/questionnaire/submit', [
            'full_name' => 'D',
            'email' => 'd@example.com',
            'country' => 'NG',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['city']);
    }

    public function test_renaming_a_question_never_moves_the_answer_key(): void
    {
        $field = $this->form()->fields()->where('slug', 'motivations')->firstOrFail();

        $this->actingAs($this->admin())
            ->putJson("/api/admin/form-fields/{$field->id}", [
                'label' => 'Why did you give?',
                'type' => $field->type,
                'step' => $field->step,
                'is_required' => false,
                'allows_other' => true,
                'options' => $field->options
                    ->map(fn ($o) => ['id' => $o->id, 'label' => $o->label, 'is_active' => true])
                    ->all(),
            ])->assertOk()
            ->assertJsonPath('data.label', 'Why did you give?')
            // Every stored answer references this slug.
            ->assertJsonPath('data.slug', 'motivations');
    }

    public function test_dropping_an_option_retires_it_rather_than_deleting_it(): void
    {
        $field = $this->form()->fields()->where('slug', 'interests')->firstOrFail();
        $keep = $field->options->first();
        $dropped = $field->options->last();

        $this->actingAs($this->admin())
            ->putJson("/api/admin/form-fields/{$field->id}", [
                'label' => $field->label,
                'type' => $field->type,
                'step' => $field->step,
                'is_required' => false,
                'allows_other' => true,
                'options' => [['id' => $keep->id, 'label' => $keep->label]],
            ])->assertOk();

        // Still present, so historic answers keep resolving to a label.
        $this->assertDatabaseHas('form_field_options', [
            'id' => $dropped->id,
            'is_active' => false,
        ]);
    }

    public function test_a_system_question_cannot_be_deleted(): void
    {
        $field = $this->form()->fields()->where('is_system', true)->firstOrFail();

        $this->actingAs($this->admin())
            ->deleteJson("/api/admin/form-fields/{$field->id}")
            ->assertStatus(422);

        $this->assertDatabaseHas('form_fields', ['id' => $field->id]);
    }

    public function test_an_ordinary_question_can_be_deleted(): void
    {
        $field = $this->form()->fields()->where('slug', 'profession')->firstOrFail();

        $this->actingAs($this->admin())
            ->deleteJson("/api/admin/form-fields/{$field->id}")
            ->assertOk();

        $this->assertDatabaseMissing('form_fields', ['id' => $field->id]);
    }

    public function test_a_new_question_gets_a_unique_slug_and_option_values(): void
    {
        $response = $this->actingAs($this->admin())
            ->postJson('/api/admin/forms/questionnaire/fields', [
                'label' => 'Country',
                'type' => 'radio',
                'step' => 1,
                'is_required' => false,
                'allows_other' => false,
                'options' => [['label' => 'Yes'], ['label' => 'Yes']],
            ])->assertCreated();

        // "country" is taken by a seeded question, so it must not collide.
        $this->assertNotSame('country', $response->json('data.slug'));

        $values = collect($response->json('data.options'))->pluck('value');
        $this->assertSame($values->unique()->count(), $values->count());
    }

    public function test_reorder_cannot_steal_a_field_from_another_form(): void
    {
        $volunteerField = FormDefinition::where('key', FormDefinition::KEY_VOLUNTEER)
            ->firstOrFail()->fields()->firstOrFail();

        $this->actingAs($this->admin())
            ->putJson('/api/admin/forms/questionnaire/fields/reorder', [
                'fields' => [['id' => $volunteerField->id, 'step' => 1, 'position' => 0]],
            ])->assertStatus(422);
    }

    public function test_an_event_answer_must_be_a_published_event(): void
    {
        // No Event factory in this project — the other suites build them the
        // same way.
        $draft = Event::create([
            'title' => 'Draft Summit',
            'starts_at' => now()->addDays(10),
            'is_published' => false,
            'created_by' => $this->admin()->id,
        ]);

        $this->postJson('/api/forms/questionnaire/submit', [
            'full_name' => 'E',
            'email' => 'e@example.com',
            'country' => 'NG',
            'event' => $draft->id,
        ])->assertCreated();

        // The id exists, so validation passes — but an unpublished event is not
        // one the visitor could have seen, so it is not attributed.
        $this->assertNull(FormSubmission::firstOrFail()->event_id);
    }

    public function test_admin_can_read_a_full_response_and_export_it(): void
    {
        $this->postJson('/api/forms/questionnaire/submit', [
            'full_name' => 'Ada',
            'email' => 'ada@example.com',
            'country' => 'Nigeria',
            'motivations' => ['other'],
            'motivations_other' => 'Word of mouth',
        ])->assertCreated();

        $submission = FormSubmission::firstOrFail();
        $admin = $this->admin();

        $this->actingAs($admin)
            ->getJson("/api/admin/form-submissions/{$submission->id}")
            ->assertOk()
            // "other" is a sentinel, not a label — only the typed text shows.
            ->assertJsonFragment(['display' => 'Word of mouth']);

        $csv = $this->actingAs($admin)
            ->get('/api/admin/forms/questionnaire/submissions/export')
            ->assertOk()
            ->streamedContent();

        $this->assertStringContainsString('What motivated you to give?', $csv);
        $this->assertStringContainsString('Word of mouth', $csv);
    }

    public function test_admin_can_search_responses_by_name_or_email(): void
    {
        foreach ([['Ada', 'ada@example.com'], ['Bee', 'bee@example.com']] as [$name, $email]) {
            $this->postJson('/api/forms/questionnaire/submit', [
                'full_name' => $name,
                'email' => $email,
                'country' => 'NG',
            ])->assertCreated();
        }

        $this->actingAs($this->admin())
            ->getJson('/api/admin/forms/questionnaire/submissions?search=bee')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.email', 'bee@example.com');
    }

    public function test_guests_cannot_reach_the_builder(): void
    {
        $this->getJson('/api/admin/forms')->assertUnauthorized();

        $this->actingAs(User::factory()->create(['role' => User::ROLE_USER]))
            ->getJson('/api/admin/forms')
            ->assertForbidden();
    }
}
