{{-- Plain-text counterpart of html/koje.blade.php. Kept in step with it:
     no hero, so the text alternative opens on the greeting too. --}}
@props([
    'unsubscribeUrl' => null,
    'reason' => null,
])
<x-mail::layout>
{{ $slot }}

{{-- Footer --}}
<x-slot:footer>
<x-mail::footer>
© {{ date('Y') }} {{ config('app.name') }}. {{ __('All rights reserved.') }}
@isset($reason)

{{ $reason }}
@endisset
@isset($unsubscribeUrl)
Unsubscribe: {{ $unsubscribeUrl }}
@endisset
</x-mail::footer>
</x-slot:footer>
</x-mail::layout>
