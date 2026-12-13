<x-mail::koje>
Hi {{ $donation->name }},

You've supported our work, and we'd love to keep you closer to it.

Creating an account lets you see the events you've registered for, keep your details
in one place, and hear first about what's coming next.

<x-mail::button :url="$url">Create your account</x-mail::button>

Everything you've already done with us will be waiting there — nothing is lost by
signing up later rather than sooner. This link is personal to you and works for the
next 30 days.

Warm regards,
**The {{ config('app.name') }} Team**
</x-mail::koje>
