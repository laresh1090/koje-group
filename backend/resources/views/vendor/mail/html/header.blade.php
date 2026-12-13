@props(['url'])
<tr>
<td class="header">
<a href="{{ $url }}" style="display: inline-block;">
{{-- Always the Koje mark. This previously branched on the slot being the
     string "Laravel" and loaded Laravel's own logo from laravel.com, which is
     what shipped to real recipients whenever APP_NAME was left at its default. --}}
<img src="{{ rtrim(config('app.frontend_url'), '/') }}/assets/img/K-logo.png" class="logo" alt="{{ trim($slot) ?: config('app.name') }}">
</a>
</td>
</tr>
