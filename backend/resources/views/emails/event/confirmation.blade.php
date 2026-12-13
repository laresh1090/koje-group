@php
    $eventUrl = rtrim(config('app.frontend_url'), '/').'/events/'.$event->slug;
@endphp
<x-mail::koje>
Hi {{ $registration->name }},

Your spot at **{{ $event->title }}** is confirmed. We've saved your seat — here's everything you need to know:

<x-mail::card
    eyebrow="Your Event"
    :title="$event->title"
    :body="$event->summary ?: 'We look forward to seeing you there.'"
    :linkUrl="$eventUrl"
    linkLabel="Open event page" />

**When:** {{ $event->starts_at->format('l, F j, Y') }} at {{ $event->starts_at->format('g:i A') }}{{ $event->ends_at ? ' – '.$event->ends_at->format('g:i A') : '' }}
@if($event->venue || $event->address)

**Where:** {{ collect([$event->venue, $event->address])->filter()->implode(', ') }}
@endif

<x-mail::button :url="$eventUrl">View Event Details</x-mail::button>

We'll send you a reminder before the event so it stays on your radar. If you have any questions, just reply to this email.

Warm regards,
**The {{ config('app.name') }} Team**
</x-mail::koje>
