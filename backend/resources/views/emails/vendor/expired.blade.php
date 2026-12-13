<x-mail::koje>
Hi {{ $profile->contact_name }},

We held a place for **{{ $profile->business_name }}** at {{ $event?->title ?? config('app.name') }}, but the payment deadline has now passed and the stall has gone back into the pool.

We know deadlines get missed for perfectly ordinary reasons. If you still want to trade with us, reply to this email today — if the stall has not already gone to someone on the waitlist, we will do what we can.

Otherwise, we would be glad to see an application from you at the next edition.

Warm regards,
**The {{ config('app.name') }} Team**
</x-mail::koje>
