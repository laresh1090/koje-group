<?php

namespace Tests\Feature;

use App\Jobs\SendCampaign;
use App\Listeners\BccInternalRecipients;
use App\Mail\CampaignEmail;
use App\Mail\CampaignRunSummary;
use App\Mail\NewsletterWelcome;
use App\Models\Campaign;
use App\Models\CampaignRecipient;
use App\Models\NewsletterSubscriber;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Mail\Events\MessageSending;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Mail;
use Symfony\Component\Mime\Email;
use Tests\TestCase;

/**
 * Every outbound email is BCC'd to the internal team addresses, EXCEPT broadcast
 * campaigns — those send one message per recipient, so copying them would put a
 * message per recipient in each internal inbox.
 *
 * These tests deliberately do NOT use Mail::fake(). The BCC is applied by a
 * MessageSending listener, and Mail::fake() short-circuits delivery before that
 * event fires — a faked assertion would pass while the real listener did
 * nothing. Instead the array transport is used and the sent Symfony message is
 * captured from the event itself.
 */
class InternalBccTest extends TestCase
{
    use RefreshDatabase;

    private const INTERNAL = ['info@kojegroup.com', 'ope.lanre@kojegroup.com'];

    /**
     * Capture the Symfony message for the next send, after listeners have run.
     *
     * Returns a mutable holder rather than a closure over a by-reference local:
     * an arrow function binds its scope BY VALUE at creation time, so
     * `fn () => $captured` would freeze the initial null even though the
     * listener later reassigned the reference. An object property is visible to
     * both sides without that subtlety.
     */
    private function captureMessage(): object
    {
        $holder = new class
        {
            public ?Email $message = null;
        };

        // Appended after the real listener, so it observes the final message.
        Event::listen(MessageSending::class, function (MessageSending $event) use ($holder) {
            $holder->message = $event->message;
        });

        return $holder;
    }

    private function bccAddresses(Email $message): array
    {
        return array_map(
            fn ($a) => strtolower($a->getAddress()),
            $message->getBcc(),
        );
    }

    public function test_transactional_mail_is_bcc_to_internal_addresses(): void
    {
        config(['mail.internal_bcc' => self::INTERNAL]);
        $message = $this->captureMessage();

        Mail::to('ada@example.com')->sendNow(
            new NewsletterWelcome(NewsletterSubscriber::create(['email' => 'ada@example.com']))
        );

        $bcc = $this->bccAddresses($message->message);

        $this->assertContains('info@kojegroup.com', $bcc);
        $this->assertContains('ope.lanre@kojegroup.com', $bcc);
    }

    public function test_internal_addresses_are_bcc_not_cc(): void
    {
        config(['mail.internal_bcc' => self::INTERNAL]);
        $message = $this->captureMessage();

        Mail::to('ada@example.com')->sendNow(
            new NewsletterWelcome(NewsletterSubscriber::create(['email' => 'ada@example.com']))
        );

        // Visible to no one: recipients must not see the internal addresses.
        $this->assertSame([], $message->message->getCc());
        $this->assertSame(
            ['ada@example.com'],
            array_map(fn ($a) => $a->getAddress(), $message->message->getTo()),
        );
    }

    public function test_campaign_sends_are_not_bcc(): void
    {
        config(['mail.internal_bcc' => self::INTERNAL]);
        $message = $this->captureMessage();

        $campaign = Campaign::create([
            'subject' => 'Monthly digest',
            'body' => 'Hello',
            'audience' => Campaign::AUDIENCE_NEWSLETTER,
            'status' => Campaign::STATUS_DRAFT,
        ]);
        $recipient = CampaignRecipient::create([
            'campaign_id' => $campaign->id,
            'email' => 'subscriber@example.com',
        ]);

        Mail::to('subscriber@example.com')->sendNow(
            new CampaignEmail($campaign, $recipient)
        );

        $this->assertSame([], $this->bccAddresses($message->message));
    }

    /**
     * The listener must stay idempotent. It previously stripped the campaign
     * marker header, which meant a second invocation (a duplicate listener
     * registration) saw no marker, mistook the campaign for ordinary mail, and
     * BCC'd it — defeating the whole exclusion. Running it twice must be
     * indistinguishable from running it once.
     */
    public function test_campaign_is_still_excluded_when_listener_runs_twice(): void
    {
        config(['mail.internal_bcc' => self::INTERNAL]);
        $message = $this->captureMessage();

        // Register a second copy, reproducing the duplicate-registration bug.
        Event::listen(MessageSending::class, BccInternalRecipients::class);

        $campaign = Campaign::create([
            'subject' => 'Monthly digest',
            'body' => 'Hello',
            'audience' => Campaign::AUDIENCE_NEWSLETTER,
            'status' => Campaign::STATUS_DRAFT,
        ]);
        $recipient = CampaignRecipient::create([
            'campaign_id' => $campaign->id,
            'email' => 'subscriber@example.com',
        ]);

        Mail::to('subscriber@example.com')->sendNow(new CampaignEmail($campaign, $recipient));

        $this->assertSame([], $this->bccAddresses($message->message));
    }

    public function test_transactional_mail_is_not_double_bcc_when_listener_runs_twice(): void
    {
        config(['mail.internal_bcc' => self::INTERNAL]);
        $message = $this->captureMessage();

        Event::listen(MessageSending::class, BccInternalRecipients::class);

        Mail::to('ada@example.com')->sendNow(
            new NewsletterWelcome(NewsletterSubscriber::create(['email' => 'ada@example.com']))
        );

        // Each internal address exactly once, not twice.
        $this->assertSame(
            ['info@kojegroup.com', 'ope.lanre@kojegroup.com'],
            $this->bccAddresses($message->message),
        );
    }

    public function test_no_bcc_when_internal_addresses_are_unset(): void
    {
        config(['mail.internal_bcc' => []]);
        $message = $this->captureMessage();

        Mail::to('ada@example.com')->sendNow(
            new NewsletterWelcome(NewsletterSubscriber::create(['email' => 'ada@example.com']))
        );

        $this->assertSame([], $this->bccAddresses($message->message));
    }

    public function test_internal_address_is_not_duplicated_when_already_a_recipient(): void
    {
        config(['mail.internal_bcc' => self::INTERNAL]);
        $message = $this->captureMessage();

        // Mail addressed TO an internal address must not also BCC it.
        Mail::to('info@kojegroup.com')->sendNow(
            new NewsletterWelcome(NewsletterSubscriber::create(['email' => 'info@kojegroup.com']))
        );

        $bcc = $this->bccAddresses($message->message);

        $this->assertNotContains('info@kojegroup.com', $bcc);
        $this->assertContains('ope.lanre@kojegroup.com', $bcc);
    }

    public function test_campaign_run_summary_goes_to_internal_addresses(): void
    {
        Mail::fake();
        config(['mail.internal_bcc' => self::INTERNAL]);

        $campaign = Campaign::create([
            'subject' => 'Monthly digest',
            'body' => 'Hello',
            'audience' => Campaign::AUDIENCE_NEWSLETTER,
            'status' => Campaign::STATUS_DRAFT,
        ]);
        NewsletterSubscriber::create(['email' => 'subscriber@example.com']);

        (new SendCampaign($campaign))->handle();

        Mail::assertQueued(
            CampaignRunSummary::class,
            fn ($mail) => $mail->hasTo('info@kojegroup.com')
                && $mail->hasTo('ope.lanre@kojegroup.com')
        );
    }

    public function test_no_run_summary_when_internal_addresses_are_unset(): void
    {
        Mail::fake();
        config(['mail.internal_bcc' => []]);

        $campaign = Campaign::create([
            'subject' => 'Monthly digest',
            'body' => 'Hello',
            'audience' => Campaign::AUDIENCE_NEWSLETTER,
            'status' => Campaign::STATUS_DRAFT,
        ]);
        NewsletterSubscriber::create(['email' => 'subscriber@example.com']);

        (new SendCampaign($campaign))->handle();

        Mail::assertNotQueued(CampaignRunSummary::class);
    }
}
