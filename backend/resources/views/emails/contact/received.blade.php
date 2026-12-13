<x-mail::koje>
Hi {{ $contact->name }},

Thanks for contacting **{{ config('app.name') }}**. We've received your message and typically respond within one business day.

Here's a copy of what you sent us for your records:

<x-mail::panel>
@if($contact->subject)
**Subject:** {{ $contact->subject }}

@endif
{{ $contact->message }}
</x-mail::panel>

There's no need to reply to this email — we'll be in touch soon. If your enquiry is urgent, feel free to reach us through the contact details on our website.

Warm regards,
**The {{ config('app.name') }} Team**
</x-mail::koje>
