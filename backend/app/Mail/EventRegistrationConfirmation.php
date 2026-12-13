<?php

namespace App\Mail;

use App\Models\EventRegistration;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class EventRegistrationConfirmation extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(public EventRegistration $registration) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: 'You\'re registered for '.$this->registration->event->title.' 🎉',
            // Forward a copy of every registration to the team. Empty when
            // MAIL_ADMIN_ADDRESS is unset, which disables forwarding.
            bcc: config('mail.admin_address'),
        );
    }

    public function content(): Content
    {
        return new Content(
            markdown: 'emails.event.confirmation',
            with: [
                'registration' => $this->registration,
                'event' => $this->registration->event,
            ],
        );
    }
}
