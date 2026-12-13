<?php

namespace App\Mail;

use App\Models\OriginalsOrder;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/**
 * Confirmation that a bespoke order arrived, BCC'd to the admin address so the
 * team hears about every new order.
 *
 * Promises no price: the fabric price is an estimate until the team has
 * checked the measurements, and the email says so.
 */
class OriginalsOrderReceived extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(public OriginalsOrder $order) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "We have your order — {$this->order->outfit_name} ({$this->order->reference})",
            bcc: config('mail.admin_address'),
        );
    }

    public function content(): Content
    {
        return new Content(
            markdown: 'emails.originals.order-received',
            with: [
                'order' => $this->order,
                'outfit' => $this->order->outfit,
            ],
        );
    }
}
