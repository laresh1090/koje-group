<x-mail::koje>
Hi {{ $profile->contact_name }},

{{-- One string, never an inline @if against surrounding words: that is what
     Blade failed to parse before, and it killed these emails at queue time. --}}
Thank you for applying to trade at {{ $event?->title ?? config('app.name') }}. We have your application for **{{ $profile->business_name }}** and our team will review it shortly.

We read every application properly rather than in a rush, so please give us a few days. You will hear from us either way — whether or not there is a place for you this time.

@if($event && $event->starts_at)
**Event:** {{ $event->starts_at->format('l, F j, Y') }}
@endif

If anything about your application changes in the meantime, just reply to this email.

Warm regards,
**The {{ config('app.name') }} Team**
</x-mail::koje>
