<x-mail::koje>
Hi {{ $profile->contact_name }},

Thank you for applying to {{ $event?->title ?? config('app.name') }}. We liked what **{{ $profile->business_name }}** is doing, but we had more strong applications than we have stalls, so we have put you on the waitlist.

That is not a no. Places do come free — vendors withdraw and payment deadlines lapse — and when one does we work down the waitlist before we look anywhere else. We will contact you straight away if that happens.

To be straightforward with you: we cannot promise a place, and we would rather say that plainly than have you buy stock on the strength of a maybe.

If your plans change, or you would rather we took you off the list, just reply and let us know.

Warm regards,
**The {{ config('app.name') }} Team**
</x-mail::koje>
