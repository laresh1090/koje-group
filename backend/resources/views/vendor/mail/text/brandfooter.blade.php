@props(['unsubscribeUrl' => null, 'reason' => null])
© {{ date('Y') }} {{ config('app.name') }}. All rights reserved.
@if(config('app.org.address')){{ config('app.org.address') }}
@endif
@isset($reason){{ $reason }}
@endisset
@isset($unsubscribeUrl)Unsubscribe: {{ $unsubscribeUrl }}
@endisset
