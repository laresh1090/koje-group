<x-mail::koje>
Hi {{ $donation->name }},

Thank you again for supporting **{{ $event?->title ?? config('app.name') }}**.

We'd love to know you a little better so we can keep you informed about the impact
your contribution is making. It takes less than three minutes.

<x-mail::button :url="$url">Answer a few questions</x-mail::button>

If now isn't a good time, the form stays open — you can come back to it whenever
suits you.

With gratitude,
**The {{ config('app.name') }} Team**
</x-mail::koje>
