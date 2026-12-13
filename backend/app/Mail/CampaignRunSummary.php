<?php

namespace App\Mail;

use App\Models\Campaign;
use App\Models\CampaignRun;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/**
 * One internal digest per finished campaign run.
 *
 * This is the internal team's visibility into broadcast sends. Campaigns are
 * excluded from the global BCC (BccInternalRecipients) because SendCampaign
 * sends one message per recipient — copying those would put a message per
 * recipient in each internal inbox. One summary carries the same information.
 */
class CampaignRunSummary extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(
        public Campaign $campaign,
        public CampaignRun $run,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: 'Campaign sent: '.$this->campaign->subject,
        );
    }

    public function content(): Content
    {
        return new Content(
            markdown: 'emails.campaign.run-summary',
            with: [
                'campaign' => $this->campaign,
                'run' => $this->run,
            ],
        );
    }
}
