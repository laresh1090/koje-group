<?php

namespace App\Mail;

use App\Models\EssentialsOrder;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/**
 * The five Koje Essentials order emails, one class with a type. Sent only
 * through EssentialsOrderMailer, which makes sure each goes once per order.
 */
class EssentialsOrderEmail extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    /** type => [subject, view]. new_order goes to staff, the rest to the customer. */
    public const TYPES = [
        'confirmed' => ['Order confirmed', 'emails.essentials.confirmed'],
        'new_order' => ['New order', 'emails.essentials.new-order'],
        'shipped' => ['Your order is on its way', 'emails.essentials.shipped'],
        'ready' => ['Your order is ready to collect', 'emails.essentials.ready'],
        'completed' => ['Thank you for shopping with us', 'emails.essentials.completed'],
    ];

    public function __construct(public EssentialsOrder $order, public string $type)
    {
        // Queued only once the order change is saved.
        $this->afterCommit();
    }

    public function envelope(): Envelope
    {
        $subject = self::TYPES[$this->type][0];
        $who = $this->type === 'new_order' ? " — {$this->order->name}" : '';

        return new Envelope(subject: "{$subject} ({$this->order->reference}){$who}");
    }

    public function content(): Content
    {
        return new Content(
            markdown: self::TYPES[$this->type][1],
            with: [
                'order' => $this->order,
                'items' => $this->order->items()->get(),
                'naira' => fn ($n) => '₦'.number_format((float) $n),
                'shopUrl' => EssentialsOrder::storeUrl('/shop'),
                // Opens My Account with the tracking form filled in.
                'trackUrl' => EssentialsOrder::storeUrl('/account?'.http_build_query([
                    'track' => $this->order->reference,
                    'email' => $this->order->email,
                ])),
                'contactUrl' => EssentialsOrder::storeUrl('/contact'),
                'adminUrl' => rtrim((string) config('app.frontend_url'), '/').'/admin/essentials/orders/'.$this->order->reference,
            ],
        );
    }
}
