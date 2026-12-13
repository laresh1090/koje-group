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
 * The decline.
 *
 * $sharedNote is passed in explicitly and is NOT read from admin_notes or from
 * the audit trail. Internal reasoning is written for colleagues and frequently
 * blunt; it reaches a vendor only when an admin deliberately shares it on that
 * transition. Getting this wrong sends someone the private note about them.
 */
class VendorApplicationRejected extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(
        public VendorApplication $application,
        public ?string $sharedNote = null,
    ) {}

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
            markdown: 'emails.vendor.rejected',
            with: [
                'application' => $this->application,
                'profile' => $this->application->profile,
                'event' => $this->application->event,
                'sharedNote' => $this->sharedNote,
            ],
        );
    }
}
