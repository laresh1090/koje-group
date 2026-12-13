@php
    $dashboardUrl = rtrim(config('app.frontend_url'), '/').'/vendor';
    $feeLine = $fee !== null
        ? $application->fee_currency.' '.number_format((float) $fee, 2)
        : null;
@endphp
<x-mail::koje>
Hi {{ $profile->contact_name }},

Good news — **{{ $profile->business_name }}** has a place at {{ $event?->title ?? config('app.name') }}.

<x-mail::card
    eyebrow="Your place"
    :title="$stallType?->name ?? 'Vendor stall'"
    :body="$stallType?->description ?: 'We will confirm your exact stall closer to the day.'" />

@if($feeLine)
**Participation fee:** {{ $feeLine }}
@if($application->fee_note)

{{ $application->fee_note }}
@endif

@if($application->payment_due_at)
**Please pay by:** {{ $application->payment_due_at->format('l, F j, Y') }}
@endif

Your place is held until that date. If payment has not reached us by then it is released to the next business on the waitlist, so please do not leave it to the last day.
@else
There is nothing to pay for this edition — your place is already secured.
@endif

<x-mail::button :url="$dashboardUrl">Open your vendor dashboard</x-mail::button>

Once your payment clears, your dashboard unlocks the marketing kit, the event guide and everything else you need to prepare.

If the date is a problem, or anything has changed since you applied, reply to this email and talk to us rather than letting the deadline pass.

Warm regards,
**The {{ config('app.name') }} Team**
</x-mail::koje>
