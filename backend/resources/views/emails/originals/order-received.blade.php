<x-mail::koje>
Hi {{ $order->name }},

Thank you for your Koje Originals order. We have your request for the **{{ $order->outfit_name }}** in **{{ $order->fabric_name }}**.

**Your reference:** {{ $order->reference }}

**What happens next**

1. We check your measurements and fabric within 2 working days.
2. We contact you to confirm the final price and how to pay. The current price in {{ $order->fabric_name }} is {{ $order->currency }} {{ number_format((float) $order->fabric_price) }}.
3. Once paid, we start making your outfit{{ $outfit?->lead_time ? ' — usually ready in '.$outfit->lead_time : '' }}.
4. We arrange delivery or pickup with you when it is ready.

@if($order->measurement_method === 'fitting' && $order->fitting_date)
**Fitting:** {{ $order->fitting_type === 'video' ? 'Video call' : 'In person' }}, around {{ $order->fitting_date->format('l, F j') }}. We will confirm the exact time.
@endif

If anything about your order changes, just reply to this email and quote your reference.

Warm regards,
**The Koje Originals Team**
</x-mail::koje>
