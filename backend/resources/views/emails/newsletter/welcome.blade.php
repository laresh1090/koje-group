@php
    $siteUrl = rtrim(config('app.frontend_url'), '/');
    $greeting = $subscriber->name ? 'Hi '.$subscriber->name.',' : 'Hi there,';
@endphp
<x-mail::koje
    :unsubscribeUrl="$subscriber->unsubscribeUrl()"
    reason="You're receiving this because you subscribed to our newsletter.">
{{ $greeting }}

Thanks for subscribing — we're glad to have you. From now on you'll be the first to hear about:

<x-mail::card
    eyebrow="What to expect"
    title="News, events & opportunities"
    body="Upcoming events, fresh insights, and updates from the team — straight to your inbox. No spam, ever." />

We only send things worth your time, and you can unsubscribe with a single click at any time using the link at the bottom of every email.

In the meantime, feel free to explore what we're working on.

<x-mail::button :url="$siteUrl">Explore {{ config('app.name') }}</x-mail::button>

Warm regards,
**The {{ config('app.name') }} Team**
</x-mail::koje>
