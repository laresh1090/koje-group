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
 * Sent when an accepted vendor let the payment window close.
 *
 * Written as a door left ajar rather than a punishment: people miss deadlines
 * for ordinary reasons, and the slot may still be there if they reply quickly.
 */
class VendorApplicationExpired extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(public VendorApplication $application) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: 'Your vendor place — '.($this->application->event?->title ?? config('app.name')),
            bcc: config('mail.admin_address'),
        );
    }

    public function content(): Content
    {
        return new Content(
            markdown: 'emails.vendor.expired',
            with: [
                'application' => $this->application,
                'profile' => $this->application->profile,
                'event' => $this->application->event,
            ],
        );
    }
}
