<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Api\Admin\Concerns\PaginatesAdminLists;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreEventRequest;
use App\Http\Requests\UpdateEventRequest;
use App\Http\Resources\EventResource;
use App\Models\Event;
use App\Models\EventFormSetting;
use App\Models\FormDefinition;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class AdminEventController extends Controller
{
    use PaginatesAdminLists;

    /**
     * List all events (published and drafts) for the admin.
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $events = Event::query()
            // ?type=popup lists only pop-up markets (the Pop-up Vendors page).
            ->when(
                in_array($request->query('type'), Event::TYPES, true),
                fn ($q) => $q->where('event_type', $request->query('type'))
            )
            // ?active=1: only events that have not ended yet, soonest first
            // (the Registrations overview).
            ->when(
                $request->boolean('active'),
                fn ($q) => $q->whereRaw('COALESCE(ends_at, starts_at) >= ?', [now()])
                    ->reorder()->oldest('starts_at'),
                fn ($q) => $q->latest('starts_at')
            )
            ->withCount([
                'registrations',
                'popupVendorApplications',
                // The Pop-up Vendors overview shows these per market; counted
                // here so it no longer downloads every sign-up to count them.
                'popupVendors as selected_vendors_count' => fn ($q) => $q->where('is_selected', true),
                'popupVendors as paid_vendors_count' => fn ($q) => $q->where('is_selected', true)->whereNotNull('paid_at'),
            ])
            // feedback_enabled reads this per row; unloaded it is 2 queries each.
            ->with('formSettings.form')
            ->paginate(self::PER_PAGE);

        return EventResource::collection($events);
    }

    /**
     * Create an event. A public page becomes available at /events/{slug}
     * automatically once it is published (slug auto-generated from the title).
     */
    public function store(StoreEventRequest $request): JsonResponse
    {
        $data = $request->validated();
        $feedback = $data['feedback_enabled'] ?? null;
        unset($data['feedback_enabled']);

        $event = Event::create([
            ...$data,
            'created_by' => $request->user()->id,
        ]);

        $this->syncFeedbackSetting($event, $feedback);

        return (new EventResource($event->loadCount('registrations')))
            ->response()
            ->setStatusCode(201);
    }

    public function show(Event $event): EventResource
    {
        return new EventResource($event->loadCount('registrations'));
    }

    public function update(UpdateEventRequest $request, Event $event): EventResource
    {
        $data = $request->validated();
        $feedback = $data['feedback_enabled'] ?? null;
        unset($data['feedback_enabled']);

        $event->update($data);

        $this->syncFeedbackSetting($event, $feedback);

        return new EventResource($event->loadCount('registrations'));
    }

    /**
     * Turn the per-event feedback form on or off.
     *
     * Kept out of the event's own columns: one boolean column per form is the
     * pattern volunteers_enabled set, and it costs a migration per form. Null
     * means the client did not send the field, so leave the setting alone.
     */
    private function syncFeedbackSetting(Event $event, ?bool $enabled): void
    {
        if ($enabled === null) {
            return;
        }

        $form = FormDefinition::where('key', FormDefinition::KEY_FEEDBACK)->first();

        if (! $form) {
            return;
        }

        EventFormSetting::updateOrCreate(
            ['event_id' => $event->id, 'form_definition_id' => $form->id],
            ['is_enabled' => $enabled],
        );
    }

    public function destroy(Event $event): JsonResponse
    {
        $event->delete();

        return response()->json(['message' => 'Event deleted.']);
    }
}
