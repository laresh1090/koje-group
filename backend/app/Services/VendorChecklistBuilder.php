<?php

namespace App\Services;

use App\Models\VendorApplication;
use App\Models\VendorResourceDownload;

/**
 * The vendor's preparation checklist, computed from state.
 *
 * There is no checklist table and nothing here is tickable by hand. Two reasons,
 * both learned the hard way by anyone who has stored one:
 *
 *  - A stored list drifts the moment an admin reverses a decision or a refund
 *    lands. The list then says "paid" while the ledger says otherwise, and the
 *    vendor believes the list.
 *  - A vendor ticking "payment completed" themselves is exactly the fiction this
 *    platform exists to remove. The payment ticks that box, not the person.
 *
 * One stored fact is unavoidable — whether they actually collected the marketing
 * kit — which is what vendor_resource_downloads is for.
 *
 * Items the vendor cannot act on say who is holding them. A checklist that shows
 * six unticked boxes with no explanation reads as neglected homework rather than
 * as waiting on someone else.
 */
class VendorChecklistBuilder
{
    /**
     * @return list<array{
     *     key: string,
     *     label: string,
     *     complete: bool,
     *     actionable: bool,
     *     waiting: string|null,
     *     href: string|null
     * }>
     */
    public function build(VendorApplication $application): array
    {
        $status = $application->status;

        $reached = fn (string ...$statuses) => in_array($status, $statuses, true);

        $decided = ! $reached(
            VendorApplication::STATUS_DRAFT,
            VendorApplication::STATUS_SUBMITTED,
            VendorApplication::STATUS_UNDER_REVIEW,
        );

        $offered = $reached(
            VendorApplication::STATUS_ACCEPTED,
            VendorApplication::STATUS_AWAITING_PAYMENT,
            VendorApplication::STATUS_PAID,
            VendorApplication::STATUS_CONFIRMED,
        );

        $paid = $reached(
            VendorApplication::STATUS_PAID,
            VendorApplication::STATUS_CONFIRMED,
        );

        $owes = $reached(
            VendorApplication::STATUS_ACCEPTED,
            VendorApplication::STATUS_AWAITING_PAYMENT,
        );

        $downloaded = VendorResourceDownload::query()
            ->where('vendor_application_id', $application->id)
            ->exists();

        $agreementRequired = filled($application->event?->agreement_body);

        return array_values(array_filter([
            [
                'key' => 'submitted',
                'label' => 'Application submitted',
                'complete' => (bool) $application->submitted_at,
                'actionable' => $status === VendorApplication::STATUS_DRAFT,
                'waiting' => null,
                'href' => $status === VendorApplication::STATUS_DRAFT
                    ? "/vendor/applications/{$application->id}"
                    : null,
            ],
            [
                'key' => 'reviewed',
                'label' => 'Application reviewed',
                'complete' => $decided,
                'actionable' => false,
                'waiting' => $reached(
                    VendorApplication::STATUS_SUBMITTED,
                    VendorApplication::STATUS_UNDER_REVIEW,
                ) ? 'With our team — nothing for you to do.' : null,
                'href' => null,
            ],
            [
                'key' => 'offered',
                'label' => 'Place offered',
                'complete' => $offered,
                'actionable' => false,
                'waiting' => $reached(VendorApplication::STATUS_WAITLISTED)
                    ? 'You are on the waitlist. We will be in touch if a place opens.'
                    : null,
                'href' => null,
            ],
            [
                'key' => 'paid',
                'label' => 'Participation fee paid',
                'complete' => $paid,
                'actionable' => $owes,
                'waiting' => $owes
                    ? 'Pay from your dashboard to secure your stall.'
                    : null,
                'href' => $owes ? "/vendor/applications/{$application->id}" : null,
            ],

            // Only shown when the edition actually has an agreement — an empty
            // requirement is worse than no requirement.
            $agreementRequired ? [
                'key' => 'agreement',
                'label' => 'Vendor agreement accepted',
                'complete' => (bool) $application->agreement_accepted_at,
                'actionable' => $paid && ! $application->agreement_accepted_at,
                'waiting' => $paid || $application->agreement_accepted_at
                    ? null
                    : 'Unlocks once your payment is confirmed.',
                'href' => $paid ? "/vendor/applications/{$application->id}" : null,
            ] : null,

            [
                'key' => 'resources',
                'label' => 'Marketing kit collected',
                'complete' => $downloaded,
                'actionable' => $paid && ! $downloaded,
                'waiting' => $paid
                    ? null
                    : 'Unlocks once your payment is confirmed.',
                'href' => $paid ? "/vendor/applications/{$application->id}" : null,
            ],
            [
                'key' => 'stall',
                'label' => 'Stall assigned',
                'complete' => filled($application->stall_number),
                'actionable' => false,
                'waiting' => $paid && blank($application->stall_number)
                    ? 'We assign stalls closer to the day.'
                    : null,
                'href' => null,
            ],
            [
                'key' => 'confirmed',
                'label' => 'Confirmed for market day',
                'complete' => $reached(VendorApplication::STATUS_CONFIRMED),
                'actionable' => false,
                'waiting' => null,
                'href' => null,
            ],
        ]));
    }
}
