<?php

namespace App\Listeners;

use App\Mail\CampaignEmail;
use Illuminate\Mail\Events\MessageSending;
use Symfony\Component\Mime\Address;

/**
 * Copies every outbound email to the internal team addresses.
 *
 * Implemented as a global MessageSending listener rather than a `bcc:` on each
 * Envelope so that new mailables inherit it automatically — the per-envelope
 * approach silently misses any mailable whose author forgets to add the line.
 *
 * BCC, not CC: recipients must not see the internal addresses, which would
 * otherwise expose them to reply-all and address harvesting on every send.
 *
 * Broadcast campaigns are deliberately EXCLUDED. SendCampaign sends one message
 * per recipient, so copying them would put one message per recipient in each
 * internal inbox (a 500-person campaign = 500 copies each), which would hit
 * provider rate limits and get the address filtered as spam. Campaign visibility
 * comes from a single per-run summary instead — see SendCampaign::finalise().
 */
class BccInternalRecipients
{
    public function handle(MessageSending $event): void
    {
        if ($this->isCampaign($event)) {
            return;
        }

        $addresses = config('mail.internal_bcc');

        if (empty($addresses)) {
            return;
        }

        $message = $event->message;

        // Never BCC someone who is already a visible recipient — they would
        // receive the mail twice, and on a To/Bcc pair some clients show both.
        $existing = [];
        foreach ([...$message->getTo(), ...$message->getCc(), ...$message->getBcc()] as $address) {
            $existing[strtolower($address->getAddress())] = true;
        }

        foreach ($addresses as $address) {
            if (! isset($existing[strtolower($address)])) {
                $message->addBcc(new Address($address));
            }
        }
    }

    /**
     * Campaign sends carry this header, set by CampaignEmail::headers(), so the
     * listener can identify them from the Symfony message alone — MessageSending
     * exposes only the message and the view data, not the mailable class.
     *
     * The header is deliberately NOT removed here, which keeps this listener
     * idempotent: stripping it would destroy the very evidence the check depends
     * on, so a second invocation (a duplicate registration, a re-fired event)
     * would see ordinary mail and BCC a campaign anyway — the exact bug this
     * comment exists to prevent.
     *
     * It therefore ships with the message. That is deliberate and harmless: an
     * `X-` header is non-standard by design, invisible in every mail client, and
     * carries no recipient data — it says only "this was a bulk send", which the
     * unsubscribe footer already makes obvious. It doubles as a debugging aid
     * when inspecting raw source in MailHog.
     */
    private function isCampaign(MessageSending $event): bool
    {
        return $event->message->getHeaders()->has(CampaignEmail::HEADER);
    }
}
