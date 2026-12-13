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
 * Acknowledgement that a vendor application arrived.
 *
 * Says nothing about the outcome and promises no place — deliberately. This is
 * the email a rejected applicant will re-read, and it must not read as though
 * they were already in.
 */
class VendorApplicationReceived extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(public VendorApplication $application) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: 'We have your application — '.($this->application->event?->title ?? config('app.name')),
            bcc: config('mail.admin_address'),
        );
    }

    public function content(): Content
    {
        return new Content(
            markdown: 'emails.vendor.received',
            with: [
                'application' => $this->application,
                'profile' => $this->application->profile,
                'event' => $this->application->event,
            ],
        );
    }
}
