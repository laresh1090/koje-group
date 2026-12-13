<?php

namespace Database\Seeders;

use App\Models\Event;
use App\Models\Payment;
use App\Models\User;
use App\Models\VendorApplication;
use App\Models\VendorApplicationEvent;
use App\Models\VendorProfile;
use App\Models\VendorStallType;
use App\Services\VendorApplicationStateMachine;
use App\Services\VendorPaymentService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Mail;

/**
 * A whole vendor market, one application per lifecycle state.
 *
 * Reaching "paid" by hand means applying, reviewing, accepting, quoting a fee
 * and paying it — five screens before you can look at the one you wanted. This
 * builds the far end of every branch so each screen has something real on it.
 *
 * TWO RULES, both deliberate:
 *
 * 1. STATUSES ARE NEVER WRITTEN DIRECTLY. Every application walks there through
 *    VendorApplicationStateMachine, exactly as the admin console does. A seeder
 *    that assigns `status = 'paid'` can invent states the app cannot produce —
 *    and then you debug the fixture instead of the feature. This one cannot:
 *    if a transition is illegal, seeding fails loudly.
 *
 * 2. MAIL IS SUPPRESSED. Acceptance and rejection notices are real queued
 *    mailables. Seeding fires a dozen of them at fake addresses, which fills
 *    MailHog with noise and would reach real people if this were ever pointed
 *    at production data.
 *
 * Not part of DatabaseSeeder — the businesses are obviously fictional but they
 * still look like vendors, and they should never appear in a real database by
 * accident. Run it deliberately:
 *
 *   php artisan db:seed --class=VendorPlatformDemoSeeder
 *
 * Safe to re-run: it upserts by slug and email, and re-bases every date on now.
 */
class VendorPlatformDemoSeeder extends Seeder
{
    /**
     * Everything created here carries this marker, so the teardown at the top
     * of the run can find its own records and nothing else.
     */
    protected const EVENT_SLUG = 'demo-pop-up-market';

    protected const VENDOR_EMAIL_DOMAIN = '@vendor.test';

    public function run(): void
    {
        // Real mailables, fake addresses. Never send these.
        Mail::fake();

        $admin = User::updateOrCreate(
            ['email' => 'admin@koje.test'],
            ['name' => 'Koje Admin', 'password' => 'password', 'role' => User::ROLE_ADMIN],
        );

        $event = $this->event($admin);
        $tiers = $this->stallTypes($event);

        $this->reset($event);

        $machine = app(VendorApplicationStateMachine::class);

        foreach ($this->vendors() as $spec) {
            $this->buildVendor($event, $tiers, $admin, $machine, $spec);
        }

        $this->report($event);
    }

    /**
     * One vendor-enabled event, dated so applications are open and the market
     * itself is still ahead — the state an admin actually works in.
     */
    protected function event(User $admin): Event
    {
        return Event::updateOrCreate(
            ['slug' => self::EVENT_SLUG],
            [
                'title' => 'DEMO — Koje Pop Up Market',
                'summary' => 'Seeded fixture for testing the vendor platform. Not a real market.',
                'description' => 'Every vendor application state, on one event, so each admin screen has something real on it.',
                'starts_at' => now()->addDays(21)->setTime(10, 0),
                'ends_at' => now()->addDays(21)->setTime(18, 0),
                'venue' => 'Koje Gallery',
                'address' => '2, Oluwakemi Street, Akowonjo, Lagos, Nigeria',
                'capacity' => 400,
                'is_published' => true,
                'created_by' => $admin->id,

                'vendor_applications_enabled' => true,
                'vendor_applications_open_at' => now()->subDays(7),
                'vendor_applications_close_at' => now()->addDays(10),
                'vendor_capacity' => 30,
                'vendor_payment_window_days' => 7,

                'vendor_guide' => '<h3>Setting up</h3><p>Doors open to vendors at 7am. Load in from the rear entrance on Oluwakemi Street — the front is kept clear for guests.</p><h3>What we provide</h3><p>One trestle table, one chair, and a shared power strip per four stalls. Bring your own extension lead.</p><h3>On the day</h3><p>Call the vendor desk on 0800 000 0000. Pack-down begins at 6pm, not before.</p>',
                'vendor_marketing_copy' => '<p>Feel free to lift any of this for your own posts.</p><p><strong>Caption:</strong> Catch us at the Koje Pop Up Market — one day only. Come early, the good stuff goes fast. 🧡</p><p><strong>Hashtags:</strong> #KojePopUp #KojeMarket #ShopSmallLagos</p>',
                'agreement_version' => '1',
                'agreement_body' => '<h3>Vendor agreement</h3><p>Your stall must be staffed for the full duration of the market. Packing down early affects every vendor around you.</p><p>Participation fees are non-refundable within 14 days of the event.</p><p>You are responsible for your own stock, float and insurance.</p>',
            ],
        );
    }

    /**
     * Three tiers, one of them deliberately tiny.
     *
     * The two-slot corner tier is the useful one: it is what lets you watch a
     * stall type sell out and the next acceptance get refused.
     *
     * @return array<string, VendorStallType>
     */
    protected function stallTypes(Event $event): array
    {
        $tiers = [
            'standard' => ['Standard table', 'One trestle table, indoor.', 15000, 20, 1],
            'corner' => ['Corner stall', 'Two open sides, highest footfall. Only two exist.', 35000, 2, 2],
            'food' => ['Food stall', 'Outdoor, power and water access.', 25000, 8, 3],
        ];

        $made = [];

        foreach ($tiers as $key => [$name, $description, $amount, $capacity, $position]) {
            $made[$key] = VendorStallType::updateOrCreate(
                ['event_id' => $event->id, 'name' => $name],
                [
                    'description' => $description,
                    'amount' => $amount,
                    'currency' => 'NGN',
                    'capacity' => $capacity,
                    'position' => $position,
                    'is_active' => true,
                ],
            );
        }

        return $made;
    }

    /**
     * Clear this event's applications so a re-run starts clean.
     *
     * Without it, the second run tries to walk an already-paid application from
     * draft and the state machine — correctly — refuses. Scoped to this event's
     * demo profiles only; nothing outside the fixture is touched.
     */
    protected function reset(Event $event): void
    {
        $applications = VendorApplication::where('event_id', $event->id)->pluck('id');

        if ($applications->isEmpty()) {
            return;
        }

        // Payments first. They point at the applications polymorphically, so
        // deleting the applications alone leaves orphaned money rows that pile
        // up on every re-run and quietly inflate the revenue figures.
        Payment::where('payable_type', (new VendorApplication)->getMorphClass())
            ->whereIn('payable_id', $applications)
            ->delete();

        VendorApplicationEvent::whereIn('vendor_application_id', $applications)->delete();
        VendorApplication::whereIn('id', $applications)->delete();
    }

    /**
     * The cast. Each entry names the state to end in and how to get there.
     *
     * @return array<int, array<string, mixed>>
     */
    protected function vendors(): array
    {
        return [
            [
                'business' => 'Adire & Co',
                'contact' => 'Bisi Adeyemi',
                'category' => 'Fashion & textiles',
                'tier' => 'standard',
                'end' => VendorApplication::STATUS_DRAFT,
                'returning' => false,
            ],
            [
                'business' => 'Lagos Loaf',
                'contact' => 'Tunde Bakare',
                'category' => 'Bakery',
                'tier' => 'food',
                'end' => VendorApplication::STATUS_SUBMITTED,
                'returning' => false,
            ],
            [
                'business' => 'Ceramics by Nkechi',
                'contact' => 'Nkechi Obi',
                'category' => 'Homeware',
                'tier' => 'standard',
                'end' => VendorApplication::STATUS_UNDER_REVIEW,
                'returning' => true,
            ],
            [
                // Accepted with a fee owing lands on awaiting_payment by design —
                // the state machine will not leave a vendor unable to pay.
                'business' => 'Shea & Salt',
                'contact' => 'Amina Yusuf',
                'category' => 'Beauty',
                'tier' => 'standard',
                'end' => VendorApplication::STATUS_AWAITING_PAYMENT,
                'returning' => false,
            ],
            [
                'business' => 'Palmwine Records',
                'contact' => 'Segun Oyelaran',
                'category' => 'Music & media',
                'tier' => 'corner',
                'end' => VendorApplication::STATUS_PAID,
                'returning' => true,
            ],
            [
                'business' => 'Iya Ronke Kitchen',
                'contact' => 'Ronke Salami',
                'category' => 'Food',
                'tier' => 'food',
                'end' => VendorApplication::STATUS_CONFIRMED,
                'returning' => true,
                'stall_number' => 'F-04',
            ],
            [
                'business' => 'Beadwork Bimbo',
                'contact' => 'Bimbo Lawal',
                'category' => 'Jewellery',
                'tier' => 'corner',
                'end' => VendorApplication::STATUS_WAITLISTED,
                'returning' => false,
                'note' => 'Strong application, but corner stalls are gone. First to promote if one frees up.',
            ],
            [
                'business' => 'Generic Imports Ltd',
                'contact' => 'A. Buyer',
                'category' => 'Retail',
                'tier' => 'standard',
                'end' => VendorApplication::STATUS_REJECTED,
                'returning' => false,
                'note' => 'Resale of imported goods. The market is for makers.',
            ],
            [
                'business' => 'Slow Reply Studio',
                'contact' => 'Chidi Eze',
                'category' => 'Art',
                'tier' => 'standard',
                'end' => VendorApplication::STATUS_EXPIRED,
                'returning' => false,
            ],
            [
                'business' => 'Mint Condition',
                'contact' => 'Zainab Bello',
                'category' => 'Vintage',
                'tier' => 'standard',
                'end' => VendorApplication::STATUS_WITHDRAWN,
                'returning' => false,
                'note' => 'Double-booked with a wedding. Asked to be considered next edition.',
            ],
            [
                // A negotiated rate, so the fee override and its note have a
                // real example on the admin screen.
                'business' => 'Koje Originals',
                'contact' => 'House Account',
                'category' => 'Fashion & textiles',
                'tier' => 'corner',
                'end' => VendorApplication::STATUS_PAID,
                'returning' => true,
                'fee_override_amount' => 0,
                'fee_note' => 'House brand — stall provided as part of the event budget.',
            ],
        ];
    }

    /**
     * Create one vendor and walk it to its end state.
     *
     * @param  array<string, VendorStallType>  $tiers
     * @param  array<string, mixed>  $spec
     */
    protected function buildVendor(
        Event $event,
        array $tiers,
        User $admin,
        VendorApplicationStateMachine $machine,
        array $spec,
    ): void {
        $slug = str($spec['business'])->slug()->value();
        $email = $slug.self::VENDOR_EMAIL_DOMAIN;

        $user = User::updateOrCreate(
            ['email' => $email],
            ['name' => $spec['contact'], 'password' => 'password', 'role' => User::ROLE_USER],
        );

        $profile = VendorProfile::updateOrCreate(
            ['user_id' => $user->id, 'business_name' => $spec['business']],
            [
                'contact_name' => $spec['contact'],
                'email' => $email,
                'phone' => '080'.str_pad((string) random_int(0, 99999999), 8, '0', STR_PAD_LEFT),
                'location' => 'Lagos, Nigeria',
                'category' => $spec['category'],
                'description' => $spec['business'].' — a seeded demo vendor for testing the platform.',
                'instagram' => '@'.str_replace('-', '', $slug),
                'is_public' => false,
            ],
        );

        $tier = $tiers[$spec['tier']];

        $application = VendorApplication::create([
            'event_id' => $event->id,
            'vendor_profile_id' => $profile->id,
            'requested_stall_type_id' => $tier->id,
            'is_returning' => $spec['returning'],
        ]);

        $this->walk($application, $spec, $tier, $admin, $machine);
    }

    /**
     * Drive the application to its target state through legal transitions only.
     *
     * The order below mirrors the state machine's own graph. Each case falls
     * through to the next, so "confirmed" genuinely passes through submitted,
     * under_review, accepted, awaiting_payment and paid — leaving the same
     * audit trail a real application would.
     *
     * @param  array<string, mixed>  $spec
     */
    protected function walk(
        VendorApplication $application,
        array $spec,
        VendorStallType $tier,
        User $admin,
        VendorApplicationStateMachine $machine,
    ): void {
        $end = $spec['end'];

        if ($end === VendorApplication::STATUS_DRAFT) {
            return;
        }

        $application = $machine->transition(
            $application,
            VendorApplication::STATUS_SUBMITTED,
            null,
            VendorApplicationEvent::ACTOR_VENDOR,
        );

        if ($end === VendorApplication::STATUS_SUBMITTED) {
            return;
        }

        $application = $machine->transition($application, VendorApplication::STATUS_UNDER_REVIEW, $admin);

        if ($end === VendorApplication::STATUS_UNDER_REVIEW) {
            return;
        }

        // The three branches that leave the happy path.
        if (in_array($end, [
            VendorApplication::STATUS_WAITLISTED,
            VendorApplication::STATUS_REJECTED,
        ], true)) {
            $machine->transition($application, $end, $admin, note: $spec['note']);

            return;
        }

        $extra = ['stall_type_id' => $tier->id];

        if (array_key_exists('fee_override_amount', $spec)) {
            $extra['fee_override_amount'] = $spec['fee_override_amount'];
            $extra['fee_note'] = $spec['fee_note'];
        }

        // Acceptance quotes the fee and, where one is owed, carries straight on
        // to awaiting_payment inside the machine itself.
        $application = $machine->transition(
            $application,
            VendorApplication::STATUS_ACCEPTED,
            $admin,
            extra: $extra,
        );

        if ($end === VendorApplication::STATUS_AWAITING_PAYMENT) {
            return;
        }

        if ($end === VendorApplication::STATUS_WITHDRAWN) {
            $machine->transition($application, $end, null, VendorApplicationEvent::ACTOR_VENDOR, $spec['note']);

            return;
        }

        if ($end === VendorApplication::STATUS_EXPIRED) {
            // Backdate the deadline, then let the real expiry rule do the work,
            // so the freed slot is released exactly as it would be in production.
            $application->forceFill(['payment_due_at' => now()->subDay()])->save();
            $machine->transition($application->refresh(), $end, $admin);

            return;
        }

        // A fee of zero is already "paid" as far as the machine is concerned;
        // only a real amount needs a payment record.
        if ($application->effectiveFee() > 0) {
            app(VendorPaymentService::class)->recordManualPayment(
                $application,
                ['channel' => 'bank_transfer', 'reference' => 'SEEDED-'.$application->id],
                $admin,
            );
        } else {
            $machine->transition($application, VendorApplication::STATUS_PAID, $admin);
        }

        $application->refresh();

        if ($end === VendorApplication::STATUS_PAID) {
            return;
        }

        $machine->transition(
            $application,
            VendorApplication::STATUS_CONFIRMED,
            $admin,
            extra: ['stall_number' => $spec['stall_number'] ?? null],
        );
    }

    /**
     * Print what was built, so the run itself tells you where to look.
     */
    protected function report(Event $event): void
    {
        $counts = VendorApplication::where('event_id', $event->id)
            ->selectRaw('status, count(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        $this->command?->info('Seeded '.$counts->sum().' vendor applications on /'.self::EVENT_SLUG);

        foreach ($counts as $status => $total) {
            $this->command?->line(sprintf('  %-18s %d', $status, $total));
        }

        $this->command?->line('');
        $this->command?->line('  Admin:  admin@koje.test / password');
        $this->command?->line('  Vendor: palmwine-records'.self::VENDOR_EMAIL_DOMAIN.' / password  (paid — full dashboard)');
        $this->command?->line('  Vendor: shea-salt'.self::VENDOR_EMAIL_DOMAIN.' / password  (owes a fee — pay flow)');
    }
}
