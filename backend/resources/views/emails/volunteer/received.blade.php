<x-mail::koje>
Hi {{ $name }},

{{-- Built as one string: an inline @if directly against surrounding words is
     what Blade failed to parse, and it silently killed every one of these
     emails at queue time. --}}
Thank you for offering to volunteer{{ $event ? ' with '.$event->title : '' }}. We've received your
application and our team will review it shortly.

We'll be in touch once we've had a chance to look through it properly — if we need
any more details, we'll just reply to this email.

Warm regards,
**The {{ config('app.name') }} Team**
</x-mail::koje>
