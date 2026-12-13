<?php

namespace App\Mail;

use App\Models\Payment;
use App\Models\VendorApplication;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/**
 * The receipt.
 *
 * Unlike DonationReceived — which is careful to say "pledged", because nothing
 * was verified — this one CAN say payment received, because it is only ever
 * sent after a server-side verification or an admin recording money they saw.
 */
class VendorPaymentReceived extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(
        public Payment $payment,
        public VendorApplication $application,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: 'Payment received — '.($this->application->event?->title ?? config('app.name')),
            bcc: config('mail.admin_address'),
        );
    }

    public function content(): Content
    {
        return new Content(
            markdown: 'emails.vendor.payment-received',
            with: [
                'payment' => $this->payment,
                'application' => $this->application,
                'profile' => $this->application->profile,
                'event' => $this->application->event,
            ],
        );
    }
}
