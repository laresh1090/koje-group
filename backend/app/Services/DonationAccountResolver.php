<?php

namespace App\Services;

use App\Models\DonationAccount;
use App\Models\Event;
use Illuminate\Support\Collection;

/**
 * Decides which receiving accounts an event shows.
 *
 * Two levels, mirroring ScheduleResolver's per-event-override-beats-global
 * cascade: accounts attached to the event win outright; otherwise the global
 * accounts are used. Deliberately not a merge — an event that defines its own
 * accounts wants exactly those, not its own plus every global one.
 *
 * An empty result is meaningful: the Support button must be hidden rather than
 * opening a modal with nowhere to send money.
 */
class DonationAccountResolver
{
    /**
     * @return Collection<int, DonationAccount>
     */
    public function forEvent(Event $event): Collection
    {
        $scoped = DonationAccount::query()
            ->where('event_id', $event->id)
            ->active()
            ->ordered()
            ->get();

        if ($scoped->isNotEmpty()) {
            return $scoped;
        }

        return DonationAccount::query()
            ->whereNull('event_id')
            ->active()
            ->ordered()
            ->get();
    }

    /**
     * The accounts a gift to Koje Group itself goes to.
     *
     * Only the global accounts — the ones an admin scoped to a single event
     * belong to that event's appeal, and taking a general donation into one
     * would misreport it against that event.
     *
     * @return Collection<int, DonationAccount>
     */
    public function general(): Collection
    {
        return DonationAccount::query()
            ->whereNull('event_id')
            ->active()
            ->ordered()
            ->get();
    }

    /**
     * Whether a donation can actually be completed: the event allows it AND
     * there is somewhere for the money to go.
     *
     * NOTE this is not what decides whether the "Support this event" button is
     * shown. That is driven by `donations_enabled` alone, so the button is
     * always offered unless an admin turned it off; the modal explains itself
     * when no account is configured yet. This method is the server-side
     * completability check.
     */
    public function canDonate(Event $event): bool
    {
        return $event->donations_enabled && $this->forEvent($event)->isNotEmpty();
    }
}
