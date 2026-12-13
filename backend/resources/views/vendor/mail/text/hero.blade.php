@props(['title' => null, 'subtitle' => null, 'image' => null, 'ctaUrl' => null, 'ctaLabel' => null])
@isset($title){{ $title }}
@endisset
@isset($subtitle){{ $subtitle }}
@endisset
@if($ctaUrl && $ctaLabel){{ $ctaLabel }}: {{ $ctaUrl }}
@endif
