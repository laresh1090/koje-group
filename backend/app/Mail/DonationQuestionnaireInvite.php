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
 * Asks a donor to complete the follow-up questionnaire.
 *
 * This is where most responses will come from. The footer link alone reaches
 * very few people, because a follow-up survey is not something anyone goes
 * looking for.
 */
class DonationQuestionnaireInvite extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(public EventDonation $donation) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'A quick question or two — '.config('app.name'));
    }

    public function content(): Content
    {
        $url = rtrim(config('app.frontend_url'), '/')
            .'/support/questionnaire?donation='.$this->donation->id;

        return new Content(
            markdown: 'emails.donation.questionnaire-invite',
            with: [
                'donation' => $this->donation,
                'event' => $this->donation->event,
                'url' => $url,
            ],
        );
    }
}
