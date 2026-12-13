<?php

namespace App\Services;

use App\Mail\VendorApplicationAccepted;
use App\Mail\VendorApplicationExpired;
use App\Mail\VendorApplicationReceived;
use App\Mail\VendorApplicationRejected;
use App\Mail\VendorApplicationWaitlisted;
use App\Mail\VendorConfirmed;
use App\Models\User;
use App\Models\VendorApplication;
use App\Models\VendorApplicationEvent;
use App\Models\VendorStallType;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;

/**
 * The only thing in the codebase that may write vendor_applications.status.
 *
 * Every transition carries side effects — a fee snapshot, a payment deadline,
 * slot accounting, an email — and must leave an audit row behind. A controller
 * setting `$application->status = 'accepted'` directly would skip all of it and
 * leave the history lying, which is why `status` is not fillable on the model.
 *
 * Ordering, deliberately: the status change and its audit row are written inside
 * one transaction, and mail is queued only after that transaction commits. Mail
 * queued inside a transaction that later rolls back is a message about something
 * that never happened, and it cannot be recalled.
 */
class VendorApplicationStateMachine
{
    /**
     * Which states may follow which.
     *
     * Anything not listed here throws. Being explicit about the whole graph is
     * what makes an illegal transition a loud error rather than a silent
     * corruption discovered an edition later.
     */
    public const ALLOWED = [
        VendorApplication::STATUS_DRAFT => [
            VendorApplication::STATUS_SUBMITTED,
            VendorApplication::STATUS_WITHDRAWN,
        ],
        VendorApplication::STATUS_SUBMITTED => [
            VendorApplication::STATUS_UNDER_REVIEW,
            // Straight-to-decision is allowed: for a small edition, a reviewer
            // reads and decides in one sitting, and forcing an under_review hop
            // would only add a click.
            VendorApplication::STATUS_ACCEPTED,
            VendorApplication::STATUS_WAITLISTED,
            VendorApplication::STATUS_REJECTED,
            VendorApplication::STATUS_WITHDRAWN,
        ],
        VendorApplication::STATUS_UNDER_REVIEW => [
            VendorApplication::STATUS_ACCEPTED,
            VendorApplication::STATUS_WAITLISTED,
            VendorApplication::STATUS_REJECTED,
            VendorApplication::STATUS_WITHDRAWN,
        ],
        VendorApplication::STATUS_WAITLISTED => [
            // The promotion path. One admin action, not a manual re-entry.
            VendorApplication::STATUS_ACCEPTED,
            VendorApplication::STATUS_REJECTED,
            VendorApplication::STATUS_WITHDRAWN,
        ],
        VendorApplication::STATUS_ACCEPTED => [
            VendorApplication::STATUS_AWAITING_PAYMENT,
            // A comped vendor owes nothing, so there is nothing to await.
            VendorApplication::STATUS_PAID,
            VendorApplication::STATUS_CONFIRMED,
            VendorApplication::STATUS_EXPIRED,
            VendorApplication::STATUS_WITHDRAWN,
            VendorApplication::STATUS_CANCELLED,
        ],
        VendorApplication::STATUS_AWAITING_PAYMENT => [
            VendorApplication::STATUS_PAID,
            VendorApplication::STATUS_EXPIRED,
            VendorApplication::STATUS_WITHDRAWN,
            VendorApplication::STATUS_CANCELLED,
        ],
        VendorApplication::STATUS_PAID => [
            VendorApplication::STATUS_CONFIRMED,
            // Withdrawing after payment is a refund conversation, but the state
            // has to be reachable or admin records it off-platform.
            VendorApplication::STATUS_WITHDRAWN,
            VendorApplication::STATUS_CANCELLED,
        ],
        VendorApplication::STATUS_CONFIRMED => [
            VendorApplication::STATUS_WITHDRAWN,
            VendorApplication::STATUS_CANCELLED,
        ],
        // Terminal. An expired vendor who reappears is re-accepted from the
        // waitlist as a new decision, not by reviving a lapsed row.
        VendorApplication::STATUS_EXPIRED => [
            VendorApplication::STATUS_ACCEPTED,
        ],
        VendorApplication::STATUS_REJECTED => [],
        VendorApplication::STATUS_WITHDRAWN => [],
        VendorApplication::STATUS_CANCELLED => [],
    ];

    /** States whose transition must carry a reason. */
    public const REQUIRES_NOTE = [
        VendorApplication::STATUS_WITHDRAWN,
        VendorApplication::STATUS_CANCELLED,
    ];

    /**
     * Move an application to a new state.
     *
     * @param  array<string, mixed>  $extra  stall_type_id, fee_override_amount,
     *                                       fee_note, stall_number
     *
     * @throws ValidationException
     */
    public function transition(
        VendorApplication $application,
        string $to,
        ?User $actor = null,
        string $actorType = VendorApplicationEvent::ACTOR_ADMIN,
        ?string $note = null,
        array $extra = [],
    ): VendorApplication {
        $from = $application->status;

        $this->assertAllowed($from, $to);

        if (in_array($to, self::REQUIRES_NOTE, true) && blank($note)) {
            throw ValidationException::withMessages([
                'note' => ['A reason is required when marking an application '.$to.'.'],
            ]);
        }

        $application = DB::transaction(function () use ($application, $from, $to, $actor, $actorType, $note, $extra) {
            match ($to) {
                VendorApplication::STATUS_SUBMITTED => $this->applySubmitted($application),
                VendorApplication::STATUS_ACCEPTED => $this->applyAccepted($application, $extra),
                VendorApplication::STATUS_WAITLISTED,
                VendorApplication::STATUS_REJECTED => $application->decided_at = now(),
                VendorApplication::STATUS_CONFIRMED => $this->applyConfirmed($application, $extra),
                default => null,
            };

            $application->status = $to;
            $application->save();

            VendorApplicationEvent::create([
                'vendor_application_id' => $application->id,
                'from_status' => $from,
                'to_status' => $to,
                'actor_id' => $actor?->id,
                'actor_type' => $actorType,
                'note' => $note,
            ]);

            return $application;
        });

        // Acceptance with a fee owing moves straight on to awaiting_payment, so
        // the vendor never sees a state that says "accepted" but offers no way
        // to pay. Recursing keeps both audit rows, which is the honest record.
        if ($to === VendorApplication::STATUS_ACCEPTED && $application->effectiveFee() > 0) {
            $application = $this->transition(
                $application,
                VendorApplication::STATUS_AWAITING_PAYMENT,
                $actor,
                $actorType,
            );
        }

        $this->notify($application, $to, $note);

        return $application->refresh();
    }

    /**
     * @throws ValidationException
     */
    protected function assertAllowed(string $from, string $to): void
    {
        if (! in_array($to, self::STATUS_LIST, true)) {
            throw ValidationException::withMessages([
                'status' => ["\"{$to}\" is not a vendor application status."],
            ]);
        }

        if ($from === $to) {
            throw ValidationException::withMessages([
                'status' => ["This application is already {$to}."],
            ]);
        }

        if (! in_array($to, self::ALLOWED[$from] ?? [], true)) {
            throw ValidationException::withMessages([
                'status' => ["An application cannot go from {$from} to {$to}."],
            ]);
        }
    }

    /** Kept beside ALLOWED so both lists are maintained together. */
    protected const STATUS_LIST = VendorApplication::STATUSES;

    /**
     * Submitting stamps the time and settles whether this is a returning vendor.
     *
     * `is_returning` is computed once, here, rather than derived per row later:
     * the admin list sorts and filters on it, and deriving it live is a query
     * per application.
     *
     * @throws ValidationException
     */
    protected function applySubmitted(VendorApplication $application): void
    {
        $event = $application->event()->first();

        if ($event && ! $event->acceptsVendorApplications()) {
            throw ValidationException::withMessages([
                'event' => ['Vendor applications are not open for this event.'],
            ]);
        }

        $application->submitted_at = now();

        $application->is_returning = VendorApplication::query()
            ->where('vendor_profile_id', $application->vendor_profile_id)
            ->where('id', '!=', $application->id)
            ->where('status', VendorApplication::STATUS_CONFIRMED)
            ->exists();
    }

    /**
     * Acceptance: assign a tier, take the slot, snapshot the fee, set the clock.
     *
     * @param  array<string, mixed>  $extra
     *
     * @throws ValidationException
     */
    protected function applyAccepted(VendorApplication $application, array $extra): void
    {
        $stallTypeId = $extra['stall_type_id']
            ?? $application->assigned_stall_type_id
            ?? $application->requested_stall_type_id;

        if (! $stallTypeId) {
            throw ValidationException::withMessages([
                'stall_type_id' => ['Choose a stall type before accepting — it sets the fee.'],
            ]);
        }

        // lockForUpdate is what makes two admins accepting the last slot in the
        // same second safe: the second waits for the first to commit and then
        // re-reads a count that includes it. Note that SQLite ignores row locks,
        // so the test suite proves the logic, not the locking — see
        // docs/plans/vendor-platform/06-appendix-testing.md.
        /** @var VendorStallType|null $stallType */
        $stallType = VendorStallType::query()
            ->whereKey($stallTypeId)
            ->lockForUpdate()
            ->first();

        if (! $stallType) {
            throw ValidationException::withMessages([
                'stall_type_id' => ['That stall type no longer exists.'],
            ]);
        }

        if ($stallType->event_id !== $application->event_id) {
            throw ValidationException::withMessages([
                'stall_type_id' => ['That stall type belongs to a different event.'],
            ]);
        }

        // Re-accepting an application that already holds this slot must not be
        // blocked by its own occupancy.
        $alreadyHolds = $application->holdsSlot()
            && (int) $application->assigned_stall_type_id === (int) $stallType->id;

        if (! $alreadyHolds && ! $stallType->hasRoom()) {
            throw ValidationException::withMessages([
                'stall_type_id' => ["\"{$stallType->name}\" is full. Free a slot or choose another tier."],
            ]);
        }

        $application->assigned_stall_type_id = $stallType->id;

        // THE SNAPSHOT. Copied, never looked up again: editing the tier price
        // afterwards, or cloning the event for the next edition, must not
        // re-price a vendor who has already been quoted.
        $application->fee_amount = $stallType->amount;
        $application->fee_currency = $stallType->currency;

        if (array_key_exists('fee_override_amount', $extra) && $extra['fee_override_amount'] !== null) {
            if (blank($extra['fee_note'] ?? null)) {
                throw ValidationException::withMessages([
                    'fee_note' => ['Say why the fee is being changed — a discount without a reason is unauditable.'],
                ]);
            }

            $application->fee_override_amount = $extra['fee_override_amount'];
            $application->fee_note = $extra['fee_note'];
        }

        $event = $application->event()->first();
        $window = $event?->vendor_payment_window_days ?? 7;

        $application->payment_due_at = now()->addDays($window)->endOfDay();
        $application->decided_at = now();
    }

    /**
     * @param  array<string, mixed>  $extra
     */
    protected function applyConfirmed(VendorApplication $application, array $extra): void
    {
        if (filled($extra['stall_number'] ?? null)) {
            $application->stall_number = $extra['stall_number'];
        }
    }

    /**
     * Queue the email this transition owes the vendor, if any.
     *
     * Called after the transaction commits. A failure to send must never undo a
     * decision that has already been recorded, so this deliberately does not
     * participate in the transaction.
     */
    protected function notify(VendorApplication $application, string $to, ?string $note): void
    {
        $application->loadMissing('profile', 'event', 'assignedStallType');

        $email = $application->profile?->email;

        if (! $email) {
            return;
        }

        $mailable = match ($to) {
            VendorApplication::STATUS_SUBMITTED => new VendorApplicationReceived($application),
            VendorApplication::STATUS_ACCEPTED => new VendorApplicationAccepted($application),
            VendorApplication::STATUS_WAITLISTED => new VendorApplicationWaitlisted($application),
            // The note is passed explicitly rather than read off the audit row:
            // an internal reason must only reach the vendor when an admin chose
            // to share it on this transition.
            VendorApplication::STATUS_REJECTED => new VendorApplicationRejected($application, $note),
            VendorApplication::STATUS_CONFIRMED => new VendorConfirmed($application),
            VendorApplication::STATUS_EXPIRED => new VendorApplicationExpired($application),
            default => null,
        };

        if ($mailable) {
            Mail::to($email)->queue($mailable);
        }
    }

    /**
     * Applications whose payment window has run out.
     *
     * Used by the expiry sweep. Kept here so the definition of "overdue" lives
     * beside the transition rules rather than drifting in a command.
     *
     * @return Builder<VendorApplication>
     */
    public function overdueQuery(): Builder
    {
        return VendorApplication::query()
            ->whereIn('status', [
                VendorApplication::STATUS_ACCEPTED,
                VendorApplication::STATUS_AWAITING_PAYMENT,
            ])
            ->whereNotNull('payment_due_at')
            ->where('payment_due_at', '<', now());
    }
}
