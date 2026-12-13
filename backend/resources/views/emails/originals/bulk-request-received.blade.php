<x-mail::koje>
Hi {{ $bulk->contact_name }},

Thank you for asking Koje Originals to {{ $bulk->kind === 'production' ? 'produce your bulk order' : 'make uniforms' }} for **{{ $bulk->organisation }}**. We have your request for about **{{ number_format($bulk->quantity) }} pieces** ({{ implode(', ', $bulk->items ?? []) }}).

**Your reference:** {{ $bulk->reference }}

**What happens next**

1. We review your request and contact you within 2 working days.
2. We send you a quote, with fabric options and timing.
3. We make a sample for you to approve.
4. Once the sample is approved and paid for, we produce and deliver the full order.

@if($bulk->sizing_method === 'visit')
You asked us to come and measure your team. We will agree a date with you when we call.
@endif

If anything changes, just reply to this email and quote your reference.

Warm regards,
**The Koje Originals Team**
</x-mail::koje>
