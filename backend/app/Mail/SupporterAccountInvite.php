<?php

namespace App\Mail;

use App\Http\Controllers\Api\SupporterAccountController;
use App\Models\EventDonation;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/**
 * Offers a donor an account, after they have already donated.
 *
 * The link is a signed URL valid for 30 days — see
 * SupporterAccountController::claimUrl().
 */
class SupporterAccountInvite extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(public EventDonation $donation) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Join the '.config('app.name').' community');
    }

    public function content(): Content
    {
        return new Content(
            markdown: 'emails.donation.account-invite',
            with: [
                'donation' => $this->donation,
                'url' => SupporterAccountController::claimUrl($this->donation->email),
            ],
        );
    }
}
