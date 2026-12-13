<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\EventRegistrationResource;
use App\Mail\EventRegistrationConfirmation;
use App\Models\Event;
use App\Models\FormDefinition;
use App\Services\FormSubmissionHandler;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;

class EventRegistrationController extends Controller
{
    /**
     * Register the current (or a guest) user for a published event and queue
     * the congratulations email.
     *
     * The questions come from the admin-editable registration form. Its name
     * and email answers become the registration row (which every email, the
     * check-in roster and the exports read); phone and notes are copied across
     * when the form still asks them. The full set of answers is kept as a form
     * submission linked to the registration.
     */
    public function store(Request $request, Event $event, FormSubmissionHandler $handler): JsonResponse
    {
        abort_unless($event->is_published, 404);

        $user = $request->user();

        // The registration window IS enforced here, not just in the UI. Hiding
        // the button is presentation; without this check a finished or closed
        // event still accepts a direct POST.
        if (! $event->acceptsRegistrations()) {
            throw ValidationException::withMessages([
                'event' => [$event->hasEnded()
                    ? 'This event has already taken place.'
                    : 'Registration for this event has closed.'],
            ]);
        }

        // The event's own registration form if it has one, else the default.
        $form = FormDefinition::forEvent($event, FormDefinition::KEY_EVENT_REGISTRATION);
        abort_unless($form, 404);

        $answers = $request->except(['event', 'donation_id']);

        // A signed-in user does not have to retype who they are.
        if ($user) {
            $answers['name'] = filled($answers['name'] ?? null) ? $answers['name'] : $user->name;
            $answers['email'] = filled($answers['email'] ?? null) ? $answers['email'] : $user->email;
        }

        // Validate first, so a bad answer is reported before the duplicate
        // check — and so nothing is stored for a request that will fail.
        $handler->validateAnswers($form, $answers);

        $email = mb_strtolower(trim((string) ($answers['email'] ?? '')));
        $name = trim((string) ($answers['name'] ?? ''));

        if ($email === '' || $name === '') {
            throw ValidationException::withMessages([
                'email' => ['Your name and email address are needed to register.'],
            ]);
        }

        // Capacity is deliberately NOT enforced here. It is a planning number
        // for the team, not a door policy — turning away a willing registrant
        // costs more than an over-subscribed list, which the admin can triage
        // from the registrations page. `is_full` still drives the "Fully
        // Booked" labelling so nobody is misled about how busy an event is.

        if ($event->registrations()->where('email', $email)->exists()) {
            throw ValidationException::withMessages([
                'email' => ['You are already registered for this event.'],
            ]);
        }

        $registration = DB::transaction(function () use ($handler, $form, $answers, $event, $user, $name, $email) {
            $submission = $handler->handle($form, $answers, [
                'user_id' => $user?->id,
                'event_id' => $event->id,
            ], validate: false);

            $scalar = fn (string $key) => is_scalar($answers[$key] ?? null) && $answers[$key] !== ''
                ? (string) $answers[$key]
                : null;

            return $event->registrations()->create([
                'user_id' => $user?->id,
                'name' => $name,
                'email' => $email,
                'phone' => $scalar('phone') !== null ? mb_substr($scalar('phone'), 0, 50) : null,
                'notes' => $scalar('notes') !== null ? mb_substr($scalar('notes'), 0, 1000) : null,
                'form_submission_id' => $submission->id,
            ]);
        });

        // Queued congratulations email (sent now, off the request cycle).
        Mail::to($registration->email)->queue(
            new EventRegistrationConfirmation($registration)
        );
        $registration->forceFill(['confirmation_email_sent_at' => now()])->save();

        return (new EventRegistrationResource($registration))
            ->response()
            ->setStatusCode(201);
    }

    /**
     * The authenticated user's own registrations.
     */
    public function mine(Request $request): JsonResponse
    {
        $registrations = $request->user()
            ->registrations()
            ->with(['event' => fn ($q) => $q->withListingData()])
            ->latest()
            ->get();

        return EventRegistrationResource::collection($registrations)->response();
    }
}
