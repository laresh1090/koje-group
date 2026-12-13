@props([
    'unsubscribeUrl' => null,
    'reason' => null,
])
@php
    $social = array_filter(config('app.org.social', []));
    $address = config('app.org.address');
    $frontend = rtrim(config('app.frontend_url'), '/');
@endphp
<tr>
<td>
<table class="koje-footer" align="center" cellpadding="0" cellspacing="0" role="presentation">
<tr>
<td align="center">
<a href="{{ $frontend }}"><img src="{{ $frontend }}/assets/img/k-logo-w.png" alt="{{ config('app.name') }}"></a>
@if(count($social))
<div class="koje-social">
@isset($social['facebook'])<a href="{{ $social['facebook'] }}">Facebook</a>@endisset
@isset($social['instagram'])<a href="{{ $social['instagram'] }}">Instagram</a>@endisset
@isset($social['twitter'])<a href="{{ $social['twitter'] }}">X</a>@endisset
@isset($social['linkedin'])<a href="{{ $social['linkedin'] }}">LinkedIn</a>@endisset
</div>
@endif
<p>&copy; {{ date('Y') }} {{ config('app.name') }}. All rights reserved.</p>
@isset($address)
<p>{{ $address }}</p>
@endisset
@isset($reason)
<p>{{ $reason }}</p>
@endisset
@isset($unsubscribeUrl)
<p><a href="{{ $unsubscribeUrl }}" class="koje-unsub">Unsubscribe</a></p>
@endisset
</td>
</tr>
</table>
</td>
</tr>
