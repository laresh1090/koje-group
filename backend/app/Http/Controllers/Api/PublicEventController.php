<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\EventResource;
use App\Models\Event;
use App\Services\DonationAccountResolver;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class PublicEventController extends Controller
{
    /**
     * List published events (upcoming first).
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        // "Past" must mean the same thing here as Event::hasEnded() — the end
        // time, falling back to the start when no end is set. Splitting on
        // starts_at alone dropped a multi-day event into Past on its opening
        // day, while it was still running and still taking sign-ups.
        $ended = fn ($q) => $q->whereRaw('COALESCE(ends_at, starts_at) < ?', [now()]);
        $notEnded = fn ($q) => $q->whereRaw('COALESCE(ends_at, starts_at) >= ?', [now()]);

        $events = Event::query()
            ->where('is_published', true)
            ->withCount('registrations')
            // feedback_enabled is read per card to decide the past-event button,
            // so eager-load it — unloaded it costs two queries per row.
            ->with('formSettings.form')
            ->when($request->boolean('upcoming'), $notEnded)
            ->when($request->filled('past'), $ended)
            // Upcoming reads soonest-first; past reads most-recent-first.
            ->orderBy('starts_at', $request->filled('past') ? 'desc' : 'asc')
            ->paginate(12);

        return EventResource::collection($events);
    }

    /**
     * Show a single published event by slug (the auto-created event page).
     */
    public function show(Event $event, DonationAccountResolver $accounts): EventResource
    {
        abort_unless($event->is_published, 404);

        $event->loadCount('registrations');

        // Only when the event allows donating — an event with donations off must
        // not leak account details, and the client hides the button on an empty
        // list rather than opening a modal with nowhere to send money.
        if ($event->donations_enabled) {
            $event->loadResolvedDonationAccounts($accounts);
        }

        return new EventResource($event);
    }
}
