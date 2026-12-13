<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\FormDefinitionResource;
use App\Http\Resources\FormSubmissionResource;
use App\Mail\PartnerEnquiryReceived;
use App\Mail\VolunteerApplicationReceived;
use App\Models\Event;
use App\Models\EventDonation;
use App\Models\EventFormSetting;
use App\Models\FormDefinition;
use App\Models\FormSubmission;
use App\Models\NewsletterSubscriber;
use App\Services\FormSubmissionHandler;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;

class FormController extends Controller
{
    /** The public form definition, for the wizard to render. */
    public function show(FormDefinition $form): FormDefinitionResource
    {
        return new FormDefinitionResource($form->load('orderedFields'));
    }

    /**
     * The form one event uses for registration or vendor sign-up: the event's
     * own copy if the admin built one, otherwise the default. The response
     * carries the resolved `key`, which is what the visitor then submits to.
     */
    public function showForEvent(Event $event, string $kind): FormDefinitionResource
    {
        abort_unless($event->is_published, 404);
        abort_unless(in_array($kind, FormDefinition::PER_EVENT_KEYS, true), 404);

        $form = FormDefinition::forEvent($event, $kind);
        abort_unless($form, 404);

        return new FormDefinitionResource($form->load('orderedFields'));
    }

    public function submit(
        Request $request,
        FormDefinition $form,
        FormSubmissionHandler $handler
    ): JsonResponse {
        // Registration and vendor forms belong to one event and have their own
        // endpoints; a response here would be filed against no event at all.
        abort_if(
            $form->event_id !== null
            || in_array($form->kind(), FormDefinition::EVENT_ONLY_KEYS, true),
            404
        );

        $meta = $request->validate([
            'donation_id' => ['nullable', 'exists:event_donations,id'],
        ]);

        $context = ['user_id' => $request->user()?->id];

        // A response reached through a donation invite is pinned to that
        // donation's event, so it cannot claim to be about a different one.
        if (! empty($meta['donation_id'])) {
            $donation = EventDonation::find($meta['donation_id']);
            $context['donation_id'] = $donation?->id;
            $context['event_id'] = $donation?->event_id;
        }

        // Everything that is not submission metadata is an answer. Passing the
        // whole request through would let a caller set donation_id twice.
        $answers = $request->except(['donation_id']);

        $submission = $handler->handle($form, $answers, $context);

        $this->afterSubmit($form, $submission, $answers);

        return (new FormSubmissionResource($submission))
            ->response()
            ->setStatusCode(201);
    }

    /**
     * Submit one form against one specific event.
     *
     * The event comes from the URL rather than an answer, so someone applying
     * from an event page cannot be recorded against a different event. Anything
     * the visitor sent under the event question is dropped for the same reason.
     *
     * $form is route-model-bound by key, so this one action serves volunteering,
     * feedback and any form added later — the per-event opt-in is data, not a
     * column per form.
     */
    public function submitForEvent(
        Request $request,
        Event $event,
        FormDefinition $form,
        FormSubmissionHandler $handler
    ): JsonResponse {
        abort_unless($event->is_published, 404);

        if (! EventFormSetting::enabledFor($event, $form)) {
            abort(422, "\"{$form->title}\" is not open for this event.");
        }

        $answers = $request->except(['donation_id', 'event']);

        $submission = $handler->handle($form, $answers, [
            'user_id' => $request->user()?->id,
            'event_id' => $event->id,
        ]);

        $this->afterSubmit($form, $submission, $answers);

        return (new FormSubmissionResource($submission))
            ->response()
            ->setStatusCode(201);
    }

    /**
     * Side effects that depend on which form was completed.
     *
     * Kept here rather than in the handler so the handler stays a pure
     * validate-and-store step that the admin preview could reuse.
     */
    protected function afterSubmit(
        FormDefinition $form,
        FormSubmission $submission,
        array $answers
    ): void {
        if ($form->key === FormDefinition::KEY_VOLUNTEER && $submission->email) {
            Mail::to($submission->email)->queue(
                new VolunteerApplicationReceived($submission)
            );
        }

        // Acknowledges the enquirer and BCCs the team, which is the part that
        // matters: the reply itself is written by a person, but without this
        // nobody was told an enquiry had come in.
        if ($form->key === FormDefinition::KEY_PARTNER && $submission->email) {
            Mail::to($submission->email)->queue(
                new PartnerEnquiryReceived($submission)
            );
        }

        // Both forms carry the same "wants_updates" question, so the opt-in
        // works identically.
        if (in_array($form->key, [
            FormDefinition::KEY_QUESTIONNAIRE,
            FormDefinition::KEY_PARTNER,
        ], true)) {
            $this->subscribeToNewsletter($submission, $answers);
        }
    }

    /**
     * Opt the respondent into the newsletter when they asked for updates.
     *
     * An existing unsubscribe is never overridden — someone who opted out stays
     * opted out even if they tick "yes" on a later form.
     */
    protected function subscribeToNewsletter(
        FormSubmission $submission,
        array $answers
    ): void {
        if (($answers['wants_updates'] ?? null) !== 'yes' || ! $submission->email) {
            return;
        }

        $subscriber = NewsletterSubscriber::firstOrNew(['email' => $submission->email]);

        if ($subscriber->exists && $subscriber->unsubscribed_at !== null) {
            return;
        }

        $subscriber->name = $subscriber->name ?: $submission->full_name;
        $subscriber->save();
    }
}
