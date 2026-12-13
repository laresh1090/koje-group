<x-mail::koje>
Hi {{ $profile->contact_name }},

Thank you for applying to {{ $event?->title ?? config('app.name') }}, and for the time you put into it.

We are not able to offer **{{ $profile->business_name }}** a place at this edition. We had far more applications than stalls, and turning down good businesses is genuinely the hardest part of putting this together.

@if($sharedNote)
{{ $sharedNote }}
@endif

This decision is about this edition only. We run these markets regularly and we would welcome an application from you next time — a no now is not a no forever.

Warm regards,
**The {{ config('app.name') }} Team**
</x-mail::koje>
