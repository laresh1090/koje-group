<?php

namespace App\Mail;

use App\Models\EventEmailLog;
use App\Models\EventRegistration;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;
use InvalidArgumentException;

/**
 * A single, parameterised event-lifecycle email. One class + one template drive
 * every touch in the follow-up sequence (week reminder, day reminder, day-of,
 * thank-you) — copy is selected by $type.
 */
class EventLifecycleEmail extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(
        public EventRegistration $registration,
        public string $type,
    ) {
        if (! array_key_exists($type, self::copyMap())) {
            throw new InvalidArgumentException("Unknown lifecycle email type: {$type}");
        }
    }

    public function envelope(): Envelope
    {
        $event = $this->registration->event;
        $subjects = [
            EventEmailLog::TYPE_REMINDER_WEEK => 'One week to go — '.$event->title,
            EventEmailLog::TYPE_REMINDER_DAY => 'Tomorrow: '.$event->title,
            EventEmailLog::TYPE_DAY_OF => 'Today’s the day! '.$event->title,
            EventEmailLog::TYPE_THANK_YOU => 'Thank you for joining '.$event->title.' 🙏',
        ];

        return new Envelope(subject: $subjects[$this->type]);
    }

    public function content(): Content
    {
        return new Content(
            markdown: 'emails.event.lifecycle',
            with: [
                'registration' => $this->registration,
                'event' => $this->registration->event,
                'type' => $this->type,
                'copy' => self::copyMap()[$this->type],
            ],
        );
    }

    /**
     * Per-type eyebrow + intro copy. Kept here so the template stays purely
     * presentational.
     */
    public static function copyMap(): array
    {
        return [
            EventEmailLog::TYPE_REMINDER_WEEK => [
                'eyebrow' => 'In one week',
                'intro' => "We can't wait to see you. Your event is just a week away — here's a refresher so you're all set.",
                'closing' => "We'll be in touch again closer to the day.",
                'showThankYou' => false,
            ],
            EventEmailLog::TYPE_REMINDER_DAY => [
                'eyebrow' => 'Tomorrow',
                'intro' => "It's almost here. Here are the final details so tomorrow runs smoothly for you.",
                'closing' => 'A few tips: arrive a little early and bring this email for reference.',
                'showThankYou' => false,
            ],
            EventEmailLog::TYPE_DAY_OF => [
                'eyebrow' => 'Today',
                'intro' => "The day is finally here. We're looking forward to seeing you — here's everything you need.",
                'closing' => 'Safe travels, and see you very soon!',
                'showThankYou' => false,
            ],
            EventEmailLog::TYPE_THANK_YOU => [
                'eyebrow' => 'That’s a wrap',
                'intro' => 'Thank you for being part of it — it wouldn’t have been the same without you.',
                'closing' => "We'd love your feedback, and we hope to see you at our next event.",
                'showThankYou' => true,
            ],
        ];
    }
}
