@props(['title' => null, 'body' => null, 'image' => null, 'linkUrl' => null, 'linkLabel' => 'Learn more', 'eyebrow' => null])
@isset($eyebrow)[{{ $eyebrow }}]
@endisset
@isset($title){{ $title }}
@endisset
@isset($body){{ $body }}
@endisset
@isset($linkUrl){{ $linkLabel }}: {{ $linkUrl }}
@endisset
