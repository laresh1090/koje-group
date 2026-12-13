<?php

namespace App\Services;

use App\Models\Campaign;
use App\Models\EventDonation;
use App\Models\FormDefinition;
use App\Models\FormSubmission;
use App\Models\NewsletterSubscriber;
use App\Models\VendorApplication;
use Illuminate\Support\Collection;

/**
 * Builds a standing audience of people already in the system: everyone who has
 * ever volunteered, or ever donated.
 *
 * This is the retargeting list — announce a new event, mail every past
 * volunteer or donor and ask them back. Deliberately *not* the same thing as
 * the volunteer_signup / donation triggers in FireCampaignTriggers, which mail
 * a single day's cohort as a drip ("3 days after you signed up..."). Those
 * cannot express "everyone, ever", which is what retargeting a new event needs.
 *
 * Giving and volunteering are always tied to an event, so every row here
 * already belongs to one. The audience spans events on purpose: the point is to
 * reach someone who helped with a *previous* event about the next one.
 */
class SupporterAudienceResolver
{
    /**
     * Everyone in the given supporter audience, one row per address.
     *
     * @return Collection<int, array{email: string, name: string|null}>
     */
    public function resolve(string $audience, ?int $eventId = null): Collection
    {
        $people = match ($audience) {
            Campaign::AUDIENCE_PAST_VOLUNTEERS => $this->pastVolunteers(),
            Campaign::AUDIENCE_PAST_DONORS => $this->pastDonors(),

            // Vendor segments. These are what replace copying eighty people into
            // a WhatsApp group before every market.
            Campaign::AUDIENCE_VENDOR_APPLICANTS => $this->vendors($eventId, [
                VendorApplication::STATUS_SUBMITTED,
                VendorApplication::STATUS_UNDER_REVIEW,
                VendorApplication::STATUS_ACCEPTED,
                VendorApplication::STATUS_AWAITING_PAYMENT,
                VendorApplication::STATUS_PAID,
                VendorApplication::STATUS_CONFIRMED,
                VendorApplication::STATUS_WAITLISTED,
            ]),
            Campaign::AUDIENCE_VENDOR_ACCEPTED => $this->vendors($eventId, [
                VendorApplication::STATUS_ACCEPTED,
                VendorApplication::STATUS_AWAITING_PAYMENT,
                VendorApplication::STATUS_PAID,
                VendorApplication::STATUS_CONFIRMED,
            ]),
            // The chase list: offered a place, has not paid for it yet.
            Campaign::AUDIENCE_VENDOR_UNPAID => $this->vendors($eventId, [
                VendorApplication::STATUS_ACCEPTED,
                VendorApplication::STATUS_AWAITING_PAYMENT,
            ]),
            Campaign::AUDIENCE_VENDOR_CONFIRMED => $this->vendors($eventId, [
                VendorApplication::STATUS_PAID,
                VendorApplication::STATUS_CONFIRMED,
            ]),
            Campaign::AUDIENCE_VENDOR_WAITLISTED => $this->vendors($eventId, [
                VendorApplication::STATUS_WAITLISTED,
            ]),
            // Across every edition — the retargeting list for a new market.
            Campaign::AUDIENCE_PAST_VENDORS => $this->vendors(null, [
                VendorApplication::STATUS_CONFIRMED,
            ]),

            default => collect(),
        };

        return $this->suppressUnsubscribed($people);
    }

    /**
     * Businesses whose application to $eventId is in one of $statuses.
     *
     * The address is the PROFILE's, not the account's: a business is the thing
     * that trades with us, and its contact address is the one kept current.
     * Passing null for the event spans every edition, which only
     * AUDIENCE_PAST_VENDORS wants.
     *
     * @param  list<string>  $statuses
     * @return Collection<int, array{email: string, name: string|null}>
     */
    protected function vendors(?int $eventId, array $statuses): Collection
    {
        return VendorApplication::query()
            ->whereIn('status', $statuses)
            ->when($eventId, fn ($q) => $q->where('event_id', $eventId))
            ->with('profile')
            ->get()
            ->map(fn (VendorApplication $a) => [
                'email' => $a->profile?->email,
                // The contact person, not the business name: an email opening
                // "Hi Jane's Bakes," reads like a mail merge, because it is one.
                'name' => $a->profile?->contact_name,
            ])
            ->filter(fn (array $p) => filled($p['email']));
    }

    /**
     * Everyone who ever applied to volunteer.
     *
     * Applications are responses to the admin-editable volunteer form, so they
     * live in form_submissions. Declined applicants are left out — someone the
     * team turned down should not be asked back automatically.
     *
     * @return Collection<int, array{email: string, name: string|null}>
     */
    protected function pastVolunteers(): Collection
    {
        return FormSubmission::query()
            ->whereHas('form', fn ($q) => $q->where('key', FormDefinition::KEY_VOLUNTEER))
            ->where('status', '!=', FormSubmission::STATUS_DECLINED)
            ->toBase()
            ->get(['email', 'full_name'])
            ->map(fn ($v) => [
                'email' => $v->email,
                'name' => $v->full_name,
            ]);
    }

    /**
     * Everyone who ever gave. Pledges count — someone who promised money is
     * still a supporter worth telling about the next event. Voided rows do not:
     * a void is how an admin marks a gift that never happened.
     *
     * @return Collection<int, array{email: string, name: string|null}>
     */
    protected function pastDonors(): Collection
    {
        return EventDonation::query()
            ->where('status', '!=', EventDonation::STATUS_VOID)
            ->toBase()
            ->get(['email', 'name'])
            ->map(fn ($d) => [
                'email' => $d->email,
                'name' => $d->name,
            ]);
    }

    /**
     * Drop blank addresses, collapse duplicates, and remove anyone who has
     * unsubscribed.
     *
     * Someone who volunteered for three events is one person, not three emails.
     * The unsubscribe check matters because these audiences are built from
     * supporter records rather than the newsletter table, so nothing else in
     * the pipeline would honour an opt-out at list-building time. SendCampaign
     * suppresses again at send time; this keeps the reviewed count honest too.
     *
     * @param  Collection<int, array{email: string, name: string|null}>  $people
     * @return Collection<int, array{email: string, name: string|null}>
     */
    protected function suppressUnsubscribed(Collection $people): Collection
    {
        $people = $people
            ->filter(fn (array $p) => filled($p['email']))
            ->unique(fn (array $p) => mb_strtolower(trim($p['email'])))
            ->values();

        if ($people->isEmpty()) {
            return $people;
        }

        // Checked in batches: one IN list holding every address breaks past
        // MySQL's 65,535-placeholder limit. A keyed lookup keeps the reject
        // linear instead of in_array's list-times-list.
        $optedOut = [];
        foreach ($people->pluck('email')->chunk(1000) as $emails) {
            NewsletterSubscriber::query()
                ->whereNotNull('unsubscribed_at')
                ->whereIn('email', $emails->values())
                ->pluck('email')
                ->each(function ($email) use (&$optedOut) {
                    $optedOut[mb_strtolower($email)] = true;
                });
        }

        return $people
            ->reject(fn (array $p) => isset($optedOut[mb_strtolower(trim($p['email']))]))
            ->values();
    }
}
