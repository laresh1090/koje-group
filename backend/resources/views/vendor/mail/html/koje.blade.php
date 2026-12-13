{{--
    Koje master email shell. Every Koje email uses this instead of mail::message.

    Emails follow a plain-letter format: logo bar, then the greeting and body.
    There is deliberately no hero panel. Calls to action belong inline in the
    body, via <x-mail::button>.

    Slots / props:
      $slot                 markdown body (rendered in the padded content cell)
      unsubscribeUrl        optional: signed unsubscribe link (newsletter/broadcast only)
      reason                optional: provenance line for the footer
--}}
@props([
    'unsubscribeUrl' => null,
    'reason' => null,
])
<x-mail::layout>
{{-- Header (Koje logo) --}}
<x-slot:header>
<x-mail::header :url="config('app.frontend_url')">
{{ config('app.name') }}
</x-mail::header>
</x-slot:header>

{{-- Body --}}
{{ $slot }}

{{-- Footer (dark brand footer) --}}
<x-slot:footer>
<x-mail::brandfooter :unsubscribeUrl="$unsubscribeUrl" :reason="$reason" />
</x-slot:footer>
</x-mail::layout>
