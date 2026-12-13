<x-mail::koje>
Hi {{ $name }},

{{-- Built as one string: an inline @if directly against surrounding words is
     what Blade failed to parse, and it silently killed every one of these
     emails at queue time. --}}
Thank you for your interest in partnering with **{{ config('app.name') }}**{{ $event ? ' on '.$event->title : '' }}. We've received your enquiry and someone from the team will be in touch to talk it through properly.

Here's a copy of what you sent us for your records:

<x-mail::panel>
@foreach($answers as $answer)
**{{ $answer->field_label }}:** {{ $answer->display() }}

@endforeach
</x-mail::panel>

No need to reply to this email — we'll come back to you directly. If anything changes in the meantime, just reply and let us know.

Warm regards,
**The {{ config('app.name') }} Team**
</x-mail::koje>
