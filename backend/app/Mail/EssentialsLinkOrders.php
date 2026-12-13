<?php

namespace App\Mail;

use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/** "Add your past orders to your account": proves the customer owns the email. */
class EssentialsLinkOrders extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(public User $user, public string $url, public int $count) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Add your past orders to your Koje Essentials account');
    }

    public function content(): Content
    {
        return new Content(markdown: 'emails.essentials.link-orders');
    }
}
