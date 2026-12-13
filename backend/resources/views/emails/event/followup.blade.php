@php
    $eventUrl = rtrim(config('app.frontend_url'), '/').'/events/'.$event->slug;
    $daysAway = (int) round(now()->startOfDay()->diffInDays($event->starts_at->copy()->startOfDay(), false));
    $countdown = $daysAway <= 0 ? 'Today' : ($daysAway === 1 ? 'Tomorrow' : 'In '.$daysAway.' days');
@endphp
<x-mail::koje>
Hi {{ $registration->name }},

Just a friendly reminder that **{{ $event->title }}** is coming up. We can't wait to see you there.

<x-mail::card
    :eyebrow="$countdown"
    :title="$event->title"
    :body="$event->summary ?: 'Everything is set — we just need you.'"
    :linkUrl="$eventUrl"
    linkLabel="Open event page" />

**When:** {{ $event->starts_at->format('l, F j, Y') }} at {{ $event->starts_at->format('g:i A') }}
@if($event->venue || $event->address)

**Where:** {{ collect([$event->venue, $event->address])->filter()->implode(', ') }}
@endif

<x-mail::button :url="$eventUrl">View Event Details</x-mail::button>

A few quick tips: arrive a little early, bring this email for reference, and reach out if anything comes up — just reply here.

See you soon,
**The {{ config('app.name') }} Team**
</x-mail::koje>
