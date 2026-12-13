@php
    // A gift to Koje Group itself has no event, so the button points at the
    // events list instead of one edition's page.
    $frontend = rtrim(config('app.frontend_url'), '/');
    $eventUrl = $event ? $frontend.'/events/'.$event->slug : $frontend.'/events';
@endphp
<x-mail::koje>
Hi {{ $donation->name }},

@if($event)
Thank you for pledging your support to **{{ $event->title }}**. Contributions like
yours are what let us keep building opportunities for creatives and entrepreneurs.
@else
Thank you for pledging your support to **{{ config('app.name') }}**. Contributions like
yours are what let us keep building opportunities for creatives and entrepreneurs.
@endif

@if($donation->pledged_amount && $donation->currency)
**Your pledge:** {{ $donation->currency }} {{ number_format((float) $donation->pledged_amount, 2) }}
@endif
@if($donation->reference)

**Your reference:** {{ $donation->reference }}
@endif

@if($account)
If you have not sent your transfer yet, here are the details again:

**Bank:** {{ $account->bank_name }}
**Account name:** {{ $account->account_name }}
**Account number:** {{ $account->account_number }}
@if($account->extra_details)
**Additional details:** {{ $account->extra_details }}
@endif
@if($account->instructions)

{{ $account->instructions }}
@endif
@endif

{{-- Stated plainly: no gateway is involved, so this cannot be a receipt. --}}
This note confirms we've recorded your pledge — it is not a payment receipt. Once we
match your transfer we'll mark it as received, and we'll be in touch if anything is unclear.

<x-mail::button :url="$eventUrl">{{ $event ? 'View Event Details' : 'See What Is Coming Up' }}</x-mail::button>

With gratitude,
**The {{ config('app.name') }} Team**
</x-mail::koje>
