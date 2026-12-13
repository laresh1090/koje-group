@props([
    'title' => null,
    'body' => null,
    'image' => null,
    'linkUrl' => null,
    'linkLabel' => 'Learn more',
    'eyebrow' => null,
])
<table class="koje-card" cellpadding="0" cellspacing="0" role="presentation" width="100%">
<tr>
<td class="koje-card-body" valign="top">
@isset($eyebrow)
<span class="koje-eyebrow">{{ $eyebrow }}</span>
@endisset
@isset($title)
<h3>{{ $title }}</h3>
@endisset
@isset($body)
<p>{{ $body }}</p>
@endisset
@isset($linkUrl)
<a href="{{ $linkUrl }}" class="koje-card-link" target="_blank" rel="noopener">{{ $linkLabel }}</a>
@endisset
</td>
@isset($image)
<td class="koje-card-img" valign="middle" align="center">
<img src="{{ $image }}" alt="" width="150" style="max-width:100%;border-radius:8px;">
</td>
@endisset
</tr>
</table>
