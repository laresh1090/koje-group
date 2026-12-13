<?php

namespace App\Mail;

use App\Models\OriginalsBulkRequest;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/**
 * Confirmation that a uniform / bulk request arrived, BCC'd to the admin
 * address so the team hears about every new request.
 */
class OriginalsBulkRequestReceived extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(public OriginalsBulkRequest $bulkRequest) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: ($this->bulkRequest->kind === 'production' ? 'We have your bulk order request' : 'We have your uniform request')
                ." — {$this->bulkRequest->organisation} ({$this->bulkRequest->reference})",
            bcc: config('mail.admin_address'),
        );
    }

    public function content(): Content
    {
        return new Content(
            markdown: 'emails.originals.bulk-request-received',
            with: ['bulk' => $this->bulkRequest],
        );
    }
}
