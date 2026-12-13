<?php

namespace Tests\Feature;

use App\Models\Event;
use App\Models\EventFormSetting;
use App\Models\FormDefinition;
use App\Models\FormSubmission;
use App\Models\User;
use Database\Seeders\FormDefinitionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * Per-event feedback: the form is generic, the event comes from the URL, and
 * the per-event opt-in is a row rather than a column.
 */
class EventFeedbackTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(FormDefinitionSeeder::class);
    }

    private function admin(): User
    {
        return User::factory()->create(['role' => User::ROLE_ADMIN]);
    }

    private function event(array $attributes = []): Event
    {
        return Event::create([
            'title' => 'Founder Summit',
            'starts_at' => now()->subWeek(),
            'ends_at' => now()->subDays(6),
            'is_published' => true,
            'created_by' => $this->admin()->id,
            ...$attributes,
        ]);
    }

    private function enableFeedback(Event $event): void
    {
        EventFormSetting::create([
            'event_id' => $event->id,
            'form_definition_id' => FormDefinition::where('key', FormDefinition::KEY_FEEDBACK)->value('id'),
            'is_enabled' => true,
        ]);
    }

    public function test_feedback_is_recorded_against_the_event_in_the_url(): void
    {
        $event = $this->event();
        $this->enableFeedback($event);

        $this->postJson("/api/events/{$event->slug}/forms/feedback/submit", [
            'name' => 'Ada',
            'email' => 'ada@example.com',
            'rating' => 'excellent',
            'highlight' => 'The panel.',
        ])->assertCreated();

        $submission = FormSubmission::latest('id')->firstOrFail();

        $this->assertSame($event->id, $submission->event_id);
        $this->assertSame('ada@example.com', $submission->email);
    }

    public function test_feedback_is_refused_when_not_enabled_for_the_event(): void
    {
        $event = $this->event();

        // No EventFormSetting row — absent means off, so opting in is explicit.
        $this->postJson("/api/events/{$event->slug}/forms/feedback/submit", [
            'rating' => 'good',
        ])->assertStatus(422);

        $this->assertDatabaseCount('form_submissions', 0);
    }

    public function test_an_event_answer_cannot_redirect_feedback_elsewhere(): void
    {
        $target = $this->event();
        $this->enableFeedback($target);

        $other = $this->event(['title' => 'Someone Elses Event']);

        // The event is taken from the URL; a submitted `event` answer is
        // dropped, so feedback cannot be filed against a different event.
        $this->postJson("/api/events/{$target->slug}/forms/feedback/submit", [
            'rating' => 'poor',
            'event' => $other->id,
        ])->assertCreated();

        $this->assertSame(
            $target->id,
            FormSubmission::latest('id')->value('event_id')
        );
    }

    public function test_feedback_is_hidden_for_an_unpublished_event(): void
    {
        $event = $this->event(['is_published' => false]);
        $this->enableFeedback($event);

        $this->postJson("/api/events/{$event->slug}/forms/feedback/submit", [
            'rating' => 'good',
        ])->assertNotFound();
    }

    public function test_admin_toggles_feedback_without_touching_the_events_table(): void
    {
        $event = $this->event();
        $token = $this->admin()->createToken('t')->plainTextToken;

        $this->withToken($token)
            ->putJson("/api/admin/events/{$event->slug}", ['feedback_enabled' => true])
            ->assertOk()
            ->assertJsonPath('data.feedback_enabled', true);

        $this->assertDatabaseHas('event_form_settings', [
            'event_id' => $event->id,
            'is_enabled' => true,
        ]);

        // And off again.
        $this->withToken($token)
            ->putJson("/api/admin/events/{$event->slug}", ['feedback_enabled' => false])
            ->assertOk()
            ->assertJsonPath('data.feedback_enabled', false);
    }

    public function test_the_original_volunteer_url_still_works(): void
    {
        $event = $this->event(['volunteers_enabled' => true]);

        // A deployed frontend still posts here; retiring it would break them.
        $this->postJson("/api/events/{$event->slug}/volunteer", [
            'name' => 'Grace',
            'email' => 'grace@example.com',
        ])->assertCreated();

        $this->assertSame($event->id, FormSubmission::latest('id')->value('event_id'));
    }

    public function test_volunteering_still_answers_to_its_own_event_switch(): void
    {
        $event = $this->event(['volunteers_enabled' => false]);

        $this->postJson("/api/events/{$event->slug}/forms/volunteer/submit", [
            'name' => 'Grace',
            'email' => 'grace@example.com',
        ])->assertStatus(422);
    }
}
