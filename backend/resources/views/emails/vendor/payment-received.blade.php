@php
    $dashboardUrl = rtrim(config('app.frontend_url'), '/').'/vendor';
    $paidLine = $payment->currency.' '.number_format((float) $payment->amount, 2);
@endphp
<x-mail::koje>
Hi {{ $profile?->contact_name }},

We have received your participation fee for {{ $event?->title ?? config('app.name') }}. **{{ $profile?->business_name }}** is paid up.

<x-mail::card
    eyebrow="Payment received"
    :title="$paidLine"
    :body="'Reference: '.($payment->provider_reference ?? $payment->our_reference)" />

**Paid on:** {{ $payment->paid_at?->format('l, F j, Y') }}

<x-mail::button :url="$dashboardUrl">Open your vendor dashboard</x-mail::button>

Your marketing kit, the event guide and your vendor resources are now unlocked on your dashboard. We will confirm your stall number closer to the day.

Keep this email for your records.

Warm regards,
**The {{ config('app.name') }} Team**
</x-mail::koje>
