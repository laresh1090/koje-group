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
 * The acceptance, carrying the fee and the deadline.
 *
 * The fee comes from effectiveFee(), never fee_amount directly, so a negotiated
 * rate is honoured here exactly as it is at checkout. The deadline is stated
 * plainly because letting it pass costs the vendor their slot.
 */
class VendorApplicationAccepted extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(public VendorApplication $application) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "You're in — ".($this->application->event?->title ?? config('app.name')),
            bcc: config('mail.admin_address'),
        );
    }

    public function content(): Content
    {
        return new Content(
            markdown: 'emails.vendor.accepted',
            with: [
                'application' => $this->application,
                'profile' => $this->application->profile,
                'event' => $this->application->event,
                'stallType' => $this->application->assignedStallType,
                'fee' => $this->application->effectiveFee(),
            ],
        );
    }
}
