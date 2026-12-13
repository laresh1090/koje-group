<?php

namespace App\Mail;

use App\Contracts\MailRecipient;
use App\Models\Campaign;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Mail\Mailables\Headers;
use Illuminate\Queue\SerializesModels;

/**
 * A single broadcast/campaign email to one recipient. The body is admin-authored
 * markdown rendered inside the branded Koje shell.
 */
class CampaignEmail extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    /**
     * Marks a message as a bulk campaign send. BccInternalRecipients uses this
     * to skip campaigns — copying a per-recipient loop would put one message per
     * recipient in the internal inboxes. Removed before the message leaves, so
     * it is never visible to recipients.
     */
    public const HEADER = 'X-Koje-Campaign';

    public function __construct(
        public Campaign $campaign,
        public MailRecipient $recipient,
        public ?string $unsubscribeUrl = null,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: $this->campaign->subject);
    }

    /**
     * Set via headers() rather than the Envelope's `using` callback: those
     * callbacks are registered before the mailer's own recipient-building pass
     * and did not survive to MessageSending, so the marker never reached the
     * listener that depends on it.
     */
    public function headers(): Headers
    {
        return new Headers(text: [self::HEADER => '1']);
    }

    public function content(): Content
    {
        return new Content(
            markdown: 'emails.campaign.broadcast',
            with: [
                'campaign' => $this->campaign,
                'recipient' => $this->recipient,
                'unsubscribeUrl' => $this->unsubscribeUrl,
            ],
        );
    }
}
