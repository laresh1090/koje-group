@php
    $greetingName = $recipient->name ?: null;
@endphp
<x-mail::koje
    :unsubscribeUrl="$unsubscribeUrl"
    reason="You're receiving this because you subscribed to updates from {{ config('app.name') }}.">
@if($greetingName)
Hi {{ $greetingName }},

@endif
{!! $campaign->body !!}

Warm regards,
**The {{ config('app.name') }} Team**
</x-mail::koje>
