@props([
    'quote' => null,
    'author' => null,
    'stars' => 5,
])
<table class="koje-testimonial" cellpadding="0" cellspacing="0" role="presentation" width="100%">
<tr>
<td align="center">
<div class="koje-stars">{!! str_repeat('&#9733;', (int) $stars) !!}</div>
@isset($quote)
<p class="koje-quote">&ldquo;{{ $quote }}&rdquo;</p>
@endisset
@isset($author)
<p class="koje-author">&mdash; {{ $author }}</p>
@endisset
</td>
</tr>
</table>
