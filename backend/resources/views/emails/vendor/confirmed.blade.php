@php
    $dashboardUrl = rtrim(config('app.frontend_url'), '/').'/vendor';
    $whereLine = collect([$event?->venue, $event?->address])->filter()->implode(', ');
@endphp
<x-mail::koje>
Hi {{ $profile->contact_name }},

You are confirmed. **{{ $profile->business_name }}** is trading at {{ $event?->title ?? config('app.name') }}.

@if($application->stall_number)
<x-mail::card
    eyebrow="Your stall"
    :title="'Stall '.$application->stall_number"
    :body="$stallType?->name ?? ''" />
@endif

@if($event && $event->starts_at)
**When:** {{ $event->starts_at->format('l, F j, Y') }} at {{ $event->starts_at->format('g:i A') }}
@endif
@if($whereLine)

**Where:** {{ $whereLine }}
@endif

<x-mail::button :url="$dashboardUrl">Open your vendor dashboard</x-mail::button>

Your dashboard has the full event guide — setup times, loading and parking, the rules, and who to call on the day. Please read it before you arrive rather than on the morning.

Any questions at all, just reply to this email.

See you there,
**The {{ config('app.name') }} Team**
</x-mail::koje>
