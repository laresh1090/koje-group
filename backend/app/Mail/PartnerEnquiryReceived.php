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
 * Acknowledges a partnership enquiry, and BCCs the team so someone knows it
 * arrived.
 *
 * A partner enquiry is answered by a person, not an autoresponder — so this
 * deliberately promises a real reply rather than pretending to be one. The BCC
 * is the point: without it the enquiry sat in the dashboard with nobody told.
 *
 * Takes a FormSubmission because the questions belong to the admin-editable
 * `partner` form, so there is no PartnerEnquiry model behind them.
 */
class PartnerEnquiryReceived extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(public FormSubmission $enquiry) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: 'We received your partnership enquiry — '.config('app.name'),
            // Forward every enquiry to the team. Empty when MAIL_ADMIN_ADDRESS
            // is unset, which disables forwarding.
            bcc: config('mail.admin_address'),
        );
    }

    public function content(): Content
    {
        // Eager-load the field so display() can resolve option values to their
        // current labels — without it the team would read "host; sponsor"
        // instead of the sentences the enquirer actually picked.
        $answers = $this->enquiry->answers()->with('field.options')->get();

        return new Content(
            markdown: 'emails.partner.received',
            with: [
                // The template greets them by name; the question is the admin's
                // to rename, so fall back rather than risk an empty greeting.
                'name' => $this->enquiry->full_name ?: 'there',
                'event' => $this->enquiry->event,
                // Only answered questions, so the summary never prints a run of
                // empty labels for the optional fields they skipped.
                'answers' => $answers->filter(fn ($answer) => filled($answer->display())),
            ],
        );
    }
}
