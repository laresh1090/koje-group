<?php

namespace App\Mail;

use App\Models\VendorApplication;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/**
 * The waitlist notice.
 *
 * Honest by design: a slot MAY open, and no promise is made that one will.
 * Overstating it here produces a vendor who has already bought stock.
 */
class VendorApplicationWaitlisted extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(public VendorApplication $application) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: 'Your application — '.($this->application->event?->title ?? config('app.name')),
            bcc: config('mail.admin_address'),
        );
    }

    public function content(): Content
    {
        return new Content(
            markdown: 'emails.vendor.waitlisted',
            with: [
                'application' => $this->application,
                'profile' => $this->application->profile,
                'event' => $this->application->event,
            ],
        );
    }
}
