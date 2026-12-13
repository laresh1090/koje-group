@props(['quote' => null, 'author' => null, 'stars' => 5])
@isset($quote)"{{ $quote }}"
@endisset
@isset($author)— {{ $author }}
@endisset
