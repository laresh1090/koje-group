<?php

namespace Tests\Feature;

use App\Mail\VendorApplicationAccepted;
use App\Mail\VendorApplicationRejected;
use App\Models\Event;
use App\Models\User;
use App\Models\VendorApplication;
use App\Models\VendorApplicationEvent;
use App\Models\VendorProfile;
use App\Models\VendorStallType;
use App\Services\VendorApplicationStateMachine;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

/**
 * The state machine is the heart of Phase 1: it is the only writer of `status`,
 * and every fee, slot and audit guarantee depends on it behaving.
 */
class VendorApplicationTest extends TestCase
{
    use RefreshDatabase;

    protected function machine(): VendorApplicationStateMachine
    {
        return app(VendorApplicationStateMachine::class);
    }

    protected function admin(): User
    {
        return User::factory()->create(['role' => User::ROLE_ADMIN]);
    }

    protected function event(array $attributes = []): Event
    {
        return Event::create(array_merge([
            'title' => 'Pop Up Market — Christmas Edition',
            'starts_at' => now()->addMonth(),
            'ends_at' => now()->addMonth()->addHours(8),
            'is_published' => true,
            'vendor_applications_enabled' => true,
            'vendor_payment_window_days' => 7,
        ], $attributes));
    }

    protected function profile(array $attributes = []): VendorProfile
    {
        static $n = 0;
        $n++;

        return VendorProfile::create(array_merge([
            'business_name' => "Business {$n}",
            'contact_name' => "Owner {$n}",
            'email' => "vendor{$n}@example.com",
        ], $attributes));
    }

    protected function stallType(Event $event, array $attributes = []): VendorStallType
    {
        return VendorStallType::create(array_merge([
            'event_id' => $event->id,
            'name' => 'Standard Table',
            'amount' => 50000,
            'currency' => 'NGN',
        ], $attributes));
    }

    protected function application(Event $event, ?VendorProfile $profile = null): VendorApplication
    {
        return VendorApplication::create([
            'event_id' => $event->id,
            'vendor_profile_id' => ($profile ?? $this->profile())->id,
        ]);
    }

    // ---------------------------------------------------------------- lifecycle

    public function test_submitting_stamps_the_time_and_records_an_audit_row(): void
    {
        Mail::fake();

        $application = $this->application($this->event());

        $this->machine()->transition(
            $application,
            VendorApplication::STATUS_SUBMITTED,
            actorType: VendorApplicationEvent::ACTOR_VENDOR,
        );

        $application->refresh();

        $this->assertSame(VendorApplication::STATUS_SUBMITTED, $application->status);
        $this->assertNotNull($application->submitted_at);

        $audit = $application->transitions()->first();
        $this->assertSame(VendorApplication::STATUS_DRAFT, $audit->from_status);
        $this->assertSame(VendorApplication::STATUS_SUBMITTED, $audit->to_status);
        $this->assertSame(VendorApplicationEvent::ACTOR_VENDOR, $audit->actor_type);
    }

    public function test_an_illegal_transition_is_rejected(): void
    {
        Mail::fake();

        $application = $this->application($this->event());

        $this->expectException(ValidationException::class);

        // draft cannot leap to confirmed — the whole review and payment story
        // would be skipped, and there would be no fee on record.
        $this->machine()->transition($application, VendorApplication::STATUS_CONFIRMED);
    }

    public function test_submitting_is_blocked_when_the_window_is_closed(): void
    {
        Mail::fake();

        $event = $this->event(['vendor_applications_close_at' => now()->subDay()]);
        $application = $this->application($event);

        $this->expectException(ValidationException::class);

        $this->machine()->transition($application, VendorApplication::STATUS_SUBMITTED);
    }

    public function test_is_returning_is_true_only_after_a_confirmed_edition(): void
    {
        Mail::fake();

        $profile = $this->profile();

        // A past edition this business actually traded at.
        $past = $this->event(['title' => 'Edition 5', 'starts_at' => now()->subMonths(6)]);
        VendorApplication::create([
            'event_id' => $past->id,
            'vendor_profile_id' => $profile->id,
        ])->forceFill(['status' => VendorApplication::STATUS_CONFIRMED])->save();

        $application = $this->application($this->event(), $profile);
        $this->machine()->transition($application, VendorApplication::STATUS_SUBMITTED);

        $this->assertTrue($application->refresh()->is_returning);
    }

    public function test_a_first_time_applicant_is_not_marked_returning(): void
    {
        Mail::fake();

        $application = $this->application($this->event());
        $this->machine()->transition($application, VendorApplication::STATUS_SUBMITTED);

        $this->assertFalse($application->refresh()->is_returning);
    }

    // --------------------------------------------------------------------- fees

    public function test_accepting_snapshots_the_fee_from_the_assigned_tier(): void
    {
        Mail::fake();

        $event = $this->event();
        $tier = $this->stallType($event, ['amount' => 75000]);
        $application = $this->application($event);

        $this->machine()->transition($application, VendorApplication::STATUS_SUBMITTED);
        $this->machine()->transition(
            $application,
            VendorApplication::STATUS_ACCEPTED,
            $this->admin(),
            extra: ['stall_type_id' => $tier->id],
        );

        $application->refresh();

        $this->assertSame('75000.00', $application->fee_amount);
        $this->assertSame('NGN', $application->fee_currency);
        $this->assertSame($tier->id, $application->assigned_stall_type_id);
        $this->assertNotNull($application->payment_due_at);
    }

    /**
     * The single most important test in Phase 1.
     *
     * Re-pricing a tier must never re-price someone already quoted against it.
     */
    public function test_editing_a_tier_price_does_not_change_an_accepted_fee(): void
    {
        Mail::fake();

        $event = $this->event();
        $tier = $this->stallType($event, ['amount' => 50000]);
        $application = $this->application($event);

        $this->machine()->transition($application, VendorApplication::STATUS_SUBMITTED);
        $this->machine()->transition(
            $application,
            VendorApplication::STATUS_ACCEPTED,
            $this->admin(),
            extra: ['stall_type_id' => $tier->id],
        );

        $tier->update(['amount' => 90000]);

        $this->assertSame('50000.00', $application->refresh()->fee_amount);
        $this->assertSame('50000.00', $application->effectiveFee());
    }

    public function test_an_override_replaces_the_effective_fee(): void
    {
        Mail::fake();

        $event = $this->event();
        $tier = $this->stallType($event, ['amount' => 50000]);
        $application = $this->application($event);

        $this->machine()->transition($application, VendorApplication::STATUS_SUBMITTED);
        $this->machine()->transition(
            $application,
            VendorApplication::STATUS_ACCEPTED,
            $this->admin(),
            extra: [
                'stall_type_id' => $tier->id,
                'fee_override_amount' => 30000,
                'fee_note' => 'Returning vendor discount',
            ],
        );

        $application->refresh();

        // The snapshot is kept alongside the override, so the discount is visible
        // as a discount rather than rewriting history.
        $this->assertSame('50000.00', $application->fee_amount);
        $this->assertSame('30000.00', $application->effectiveFee());
    }

    public function test_an_override_without_a_reason_is_rejected(): void
    {
        Mail::fake();

        $event = $this->event();
        $tier = $this->stallType($event);
        $application = $this->application($event);

        $this->machine()->transition($application, VendorApplication::STATUS_SUBMITTED);

        $this->expectException(ValidationException::class);

        $this->machine()->transition(
            $application,
            VendorApplication::STATUS_ACCEPTED,
            $this->admin(),
            extra: ['stall_type_id' => $tier->id, 'fee_override_amount' => 1000],
        );
    }

    public function test_accepting_without_a_tier_is_rejected(): void
    {
        Mail::fake();

        $application = $this->application($this->event());
        $this->machine()->transition($application, VendorApplication::STATUS_SUBMITTED);

        $this->expectException(ValidationException::class);

        $this->machine()->transition($application, VendorApplication::STATUS_ACCEPTED, $this->admin());
    }

    public function test_a_fee_bearing_acceptance_moves_on_to_awaiting_payment(): void
    {
        Mail::fake();

        $event = $this->event();
        $tier = $this->stallType($event, ['amount' => 25000]);
        $application = $this->application($event);

        $this->machine()->transition($application, VendorApplication::STATUS_SUBMITTED);
        $this->machine()->transition(
            $application,
            VendorApplication::STATUS_ACCEPTED,
            $this->admin(),
            extra: ['stall_type_id' => $tier->id],
        );

        $this->assertSame(VendorApplication::STATUS_AWAITING_PAYMENT, $application->refresh()->status);

        // Both steps are on the record — the vendor was accepted, and then owed.
        $this->assertContains(
            VendorApplication::STATUS_ACCEPTED,
            $application->transitions()->pluck('to_status')->all()
        );
    }

    public function test_a_free_stall_stays_accepted_with_nothing_to_pay(): void
    {
        Mail::fake();

        $event = $this->event();
        $tier = $this->stallType($event, ['amount' => 0, 'name' => 'Community Stall']);
        $application = $this->application($event);

        $this->machine()->transition($application, VendorApplication::STATUS_SUBMITTED);
        $this->machine()->transition(
            $application,
            VendorApplication::STATUS_ACCEPTED,
            $this->admin(),
            extra: ['stall_type_id' => $tier->id],
        );

        $this->assertSame(VendorApplication::STATUS_ACCEPTED, $application->refresh()->status);
    }

    // ----------------------------------------------------------------- capacity

    public function test_a_tier_stops_accepting_once_it_is_full(): void
    {
        Mail::fake();

        $event = $this->event();
        $tier = $this->stallType($event, ['capacity' => 2]);
        $admin = $this->admin();

        foreach (range(1, 2) as $i) {
            $application = $this->application($event);
            $this->machine()->transition($application, VendorApplication::STATUS_SUBMITTED);
            $this->machine()->transition(
                $application,
                VendorApplication::STATUS_ACCEPTED,
                $admin,
                extra: ['stall_type_id' => $tier->id],
            );
        }

        $third = $this->application($event);
        $this->machine()->transition($third, VendorApplication::STATUS_SUBMITTED);

        $this->expectException(ValidationException::class);

        $this->machine()->transition(
            $third,
            VendorApplication::STATUS_ACCEPTED,
            $admin,
            extra: ['stall_type_id' => $tier->id],
        );
    }

    /**
     * The property that makes the payment deadline meaningful: letting an
     * acceptance lapse hands the slot back with no extra bookkeeping.
     */
    public function test_expiring_an_application_frees_its_slot(): void
    {
        Mail::fake();

        $event = $this->event();
        $tier = $this->stallType($event, ['capacity' => 1]);
        $admin = $this->admin();

        $first = $this->application($event);
        $this->machine()->transition($first, VendorApplication::STATUS_SUBMITTED);
        $this->machine()->transition(
            $first,
            VendorApplication::STATUS_ACCEPTED,
            $admin,
            extra: ['stall_type_id' => $tier->id],
        );

        $this->assertFalse($tier->refresh()->hasRoom());

        $this->machine()->transition(
            $first,
            VendorApplication::STATUS_EXPIRED,
            actorType: VendorApplicationEvent::ACTOR_SYSTEM,
        );

        $this->assertTrue($tier->refresh()->hasRoom());

        // And the freed slot is genuinely usable by the next business.
        $second = $this->application($event);
        $this->machine()->transition($second, VendorApplication::STATUS_SUBMITTED);
        $this->machine()->transition(
            $second,
            VendorApplication::STATUS_ACCEPTED,
            $admin,
            extra: ['stall_type_id' => $tier->id],
        );

        $this->assertTrue($second->refresh()->holdsSlot());
    }

    public function test_a_waitlisted_vendor_can_be_promoted(): void
    {
        Mail::fake();

        $event = $this->event();
        $tier = $this->stallType($event);
        $admin = $this->admin();

        $application = $this->application($event);
        $this->machine()->transition($application, VendorApplication::STATUS_SUBMITTED);
        $this->machine()->transition($application, VendorApplication::STATUS_WAITLISTED, $admin);

        $this->machine()->transition(
            $application,
            VendorApplication::STATUS_ACCEPTED,
            $admin,
            extra: ['stall_type_id' => $tier->id],
        );

        $this->assertTrue($application->refresh()->holdsSlot());
    }

    public function test_a_tier_from_another_event_cannot_be_assigned(): void
    {
        Mail::fake();

        $event = $this->event();
        $otherTier = $this->stallType($this->event(['title' => 'Different Edition']));
        $application = $this->application($event);

        $this->machine()->transition($application, VendorApplication::STATUS_SUBMITTED);

        $this->expectException(ValidationException::class);

        $this->machine()->transition(
            $application,
            VendorApplication::STATUS_ACCEPTED,
            $this->admin(),
            extra: ['stall_type_id' => $otherTier->id],
        );
    }

    // -------------------------------------------------------------------- notes

    public function test_withdrawing_requires_a_reason(): void
    {
        Mail::fake();

        $application = $this->application($this->event());
        $this->machine()->transition($application, VendorApplication::STATUS_SUBMITTED);

        $this->expectException(ValidationException::class);

        $this->machine()->transition($application, VendorApplication::STATUS_WITHDRAWN);
    }

    // --------------------------------------------------------------------- mail

    public function test_acceptance_emails_the_vendor_with_the_fee(): void
    {
        Mail::fake();

        $event = $this->event();
        $tier = $this->stallType($event, ['amount' => 60000]);
        $profile = $this->profile(['email' => 'shop@example.com']);
        $application = $this->application($event, $profile);

        $this->machine()->transition($application, VendorApplication::STATUS_SUBMITTED);
        $this->machine()->transition(
            $application,
            VendorApplication::STATUS_ACCEPTED,
            $this->admin(),
            extra: ['stall_type_id' => $tier->id],
        );

        Mail::assertQueued(
            VendorApplicationAccepted::class,
            fn ($mail) => $mail->hasTo('shop@example.com')
        );
    }

    /**
     * An internal rejection note must never travel unless it was shared on that
     * transition — this is the difference between a private judgement and a
     * message sent to the person it is about.
     */
    public function test_a_rejection_only_carries_a_note_that_was_shared(): void
    {
        Mail::fake();

        $application = $this->application($this->event());
        $application->update(['admin_notes' => 'Product overlaps three other vendors.']);

        $this->machine()->transition($application, VendorApplication::STATUS_SUBMITTED);
        $this->machine()->transition($application, VendorApplication::STATUS_REJECTED, $this->admin());

        Mail::assertQueued(
            VendorApplicationRejected::class,
            fn ($mail) => $mail->sharedNote === null
        );
    }
}
