<?php

namespace App\Mail;

use App\Models\EventDonation;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/**
 * Acknowledgement sent when someone pledges a donation to an event.
 *
 * Deliberately NOT a payment receipt: no gateway is involved, so at this point
 * nobody has verified that money moved. The copy says "thank you for pledging"
 * rather than "payment received" — claiming otherwise would be a false record.
 */
class DonationReceived extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(public EventDonation $donation) {}

    public function envelope(): Envelope
    {
        // A gift to Koje Group itself has no event, so fall back to the org
        // name rather than dereferencing a null relation.
        return new Envelope(
            subject: 'Thank you for supporting '.($this->donation->event?->title ?? config('app.name')),
            bcc: config('mail.admin_address'),
        );
    }

    public function content(): Content
    {
        return new Content(
            markdown: 'emails.donation.received',
            with: [
                'donation' => $this->donation,
                'event' => $this->donation->event,
                'account' => $this->donation->account,
            ],
        );
    }
}
