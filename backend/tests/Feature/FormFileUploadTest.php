<?php

namespace Tests\Feature;

use App\Models\Event;
use App\Models\FormDefinition;
use App\Models\FormField;
use App\Models\FormUpload;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * "File upload" questions: upload first, then submit the token as the answer.
 */
class FormFileUploadTest extends TestCase
{
    use RefreshDatabase;

    protected Event $event;

    protected FormField $field;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        Storage::fake(FormUpload::DISK);

        $this->event = Event::create([
            'title' => 'Pop Up Market',
            'starts_at' => now()->addMonth(),
            'is_published' => true,
            'event_type' => Event::TYPE_POPUP,
        ]);

        Sanctum::actingAs(User::factory()->create(['role' => User::ROLE_ADMIN]));

        $copy = $this->postJson("/api/admin/events/{$this->event->slug}/forms/popup_vendor")
            ->assertSuccessful()->json('data');

        $this->postJson("/api/admin/forms/{$copy['key']}/fields", [
            'label' => 'Brand logo',
            'type' => 'file',
            'accept' => 'images',
            'step' => 1,
            'is_required' => true,
        ])->assertCreated();

        $this->field = FormField::where('label', 'Brand logo')->firstOrFail();
    }

    protected function payload(array $extra = []): array
    {
        return [
            'brand_name' => 'Ada Candles',
            'name' => 'Ada Obi',
            'email' => 'ada@example.com',
            'phone' => '08000000000',
            'products' => 'Candles',
            ...$extra,
        ];
    }

    protected function submit(array $answers)
    {
        $key = FormDefinition::forEvent($this->event, 'popup_vendor')->key;

        return $this->postJson("/api/events/{$this->event->slug}/forms/{$key}/submit", $answers);
    }

    public function test_a_file_is_uploaded_then_submitted_and_admins_can_open_it(): void
    {
        $token = $this->post('/api/form-uploads', [
            'field_id' => $this->field->id,
            'file' => UploadedFile::fake()->image('logo.png'),
        ], ['Accept' => 'application/json'])->assertCreated()->json('data.token');

        $this->submit($this->payload(['brand_logo' => $token]))->assertCreated();

        $upload = FormUpload::where('token', $token)->first();
        $this->assertNotNull($upload->form_submission_id);
        Storage::disk(FormUpload::DISK)->assertExists($upload->path);

        $answer = collect(
            $this->getJson("/api/admin/events/{$this->event->slug}/popup-vendors")
                ->json('data.applications.0.answers')
        )->firstWhere('field_slug', 'brand_logo');

        $this->assertSame('logo.png', $answer['display']);
        $this->get($answer['file']['url'])->assertOk();
        $this->get($answer['file']['download_url'])
            ->assertOk()
            ->assertHeader('content-disposition', 'attachment; filename=logo.png');
    }

    public function test_the_active_events_list_counts_guests_and_vendors(): void
    {
        Event::create([
            'title' => 'Finished',
            'starts_at' => now()->subWeek(),
            'is_published' => true,
        ]);

        $token = $this->post('/api/form-uploads', [
            'field_id' => $this->field->id,
            'file' => UploadedFile::fake()->image('logo.png'),
        ], ['Accept' => 'application/json'])->json('data.token');
        $this->submit($this->payload(['brand_logo' => $token]))->assertCreated();

        $rows = $this->getJson('/api/admin/events?active=1')->assertOk()->json('data');

        $this->assertSame(['pop-up-market'], array_column($rows, 'slug'));
        $this->assertSame(1, $rows[0]['popup_vendor_applications_count']);
        $this->assertSame(0, $rows[0]['registrations_count']);
    }

    public function test_a_required_file_question_must_be_answered(): void
    {
        $this->submit($this->payload())->assertStatus(422)->assertJsonValidationErrors('brand_logo');
    }

    public function test_the_wrong_kind_of_file_is_refused(): void
    {
        $this->post('/api/form-uploads', [
            'field_id' => $this->field->id,
            'file' => UploadedFile::fake()->create('notes.pdf', 50, 'application/pdf'),
        ], ['Accept' => 'application/json'])->assertStatus(422);
    }

    public function test_a_file_over_the_limit_is_refused(): void
    {
        $this->post('/api/form-uploads', [
            'field_id' => $this->field->id,
            'file' => UploadedFile::fake()->image('huge.png')->size(FormField::MAX_FILE_KB + 1),
        ], ['Accept' => 'application/json'])->assertStatus(422);
    }

    public function test_an_upload_cannot_be_used_twice_or_for_another_question(): void
    {
        $token = $this->post('/api/form-uploads', [
            'field_id' => $this->field->id,
            'file' => UploadedFile::fake()->image('logo.png'),
        ], ['Accept' => 'application/json'])->json('data.token');

        $this->submit($this->payload(['brand_logo' => $token]))->assertCreated();
        $this->submit($this->payload(['brand_logo' => $token, 'email' => 'b@example.com']))
            ->assertStatus(422);

        $this->submit($this->payload(['brand_logo' => 'made-up-token', 'email' => 'c@example.com']))
            ->assertStatus(422);
    }

    public function test_only_file_questions_take_uploads(): void
    {
        $textField = FormField::where('type', 'text')->firstOrFail();

        $this->post('/api/form-uploads', [
            'field_id' => $textField->id,
            'file' => UploadedFile::fake()->image('logo.png'),
        ], ['Accept' => 'application/json'])->assertNotFound();
    }

    public function test_the_file_link_needs_a_valid_signature(): void
    {
        $token = $this->post('/api/form-uploads', [
            'field_id' => $this->field->id,
            'file' => UploadedFile::fake()->image('logo.png'),
        ], ['Accept' => 'application/json'])->json('data.token');

        $this->get("/api/form-uploads/{$token}")->assertForbidden();
    }

    public function test_unsubmitted_uploads_are_pruned_after_a_day(): void
    {
        $upload = FormUpload::create([
            'token' => 'old',
            'form_field_id' => $this->field->id,
            'path' => 'form-uploads/old.png',
            'original_name' => 'old.png',
            'size' => 10,
        ]);
        $upload->forceFill(['created_at' => now()->subDays(2)])->save();

        $this->artisan('model:prune', ['--model' => [FormUpload::class]]);

        $this->assertModelMissing($upload);
    }
}
