<?php

namespace App\Mail;

use App\Models\FormSubmission;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/**
 * Acknowledges a volunteer application. Deliberately does not promise a place —
 * applications start as `pending` and an admin decides.
 *
 * Takes a FormSubmission: applications are answers to the admin-editable
 * volunteer form, so there is no VolunteerApplication model behind them any
 * more.
 */
class VolunteerApplicationReceived extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(public FormSubmission $application) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: 'We received your volunteer application',
            bcc: config('mail.admin_address'),
        );
    }

    public function content(): Content
    {
        return new Content(
            markdown: 'emails.volunteer.received',
            with: [
                // The template greets them by name; a submission stores it as
                // full_name, and the question is the admin's to rename, so fall
                // back rather than risk an empty greeting.
                'name' => $this->application->full_name ?: 'there',
                'event' => $this->application->event,
            ],
        );
    }
}
