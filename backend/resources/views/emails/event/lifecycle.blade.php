@php
    $eventUrl = rtrim(config('app.frontend_url'), '/').'/events/'.$event->slug;
    $whereLine = collect([$event->venue, $event->address])->filter()->implode(', ');
@endphp
<x-mail::koje>
Hi {{ $registration->name }},

{{ $copy['intro'] }}

<x-mail::card
    :eyebrow="$copy['eyebrow']"
    :title="$event->title"
    :body="$event->summary ?: 'We look forward to seeing you.'"
    :linkUrl="$eventUrl"
    linkLabel="Open event page" />

@unless($copy['showThankYou'])
**When:** {{ $event->starts_at->format('l, F j, Y') }} at {{ $event->starts_at->format('g:i A') }}
@if($whereLine)

**Where:** {{ $whereLine }}
@endif
@endunless

<x-mail::button :url="$eventUrl">{{ $copy['showThankYou'] ? 'View Event' : 'View Event Details' }}</x-mail::button>

{{ $copy['closing'] }}

@if($copy['showThankYou'])
If you have a moment, we'd genuinely appreciate your feedback — just reply to this email and let us know how it went.
@else
If anything comes up, just reply to this email — we're happy to help.
@endif

Warm regards,
**The {{ config('app.name') }} Team**
</x-mail::koje>
