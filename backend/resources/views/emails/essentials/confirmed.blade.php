<x-mail::koje>
Hi {{ $order->name }},

Thank you for shopping with Koje Essentials. Your payment came through and your order is confirmed.

**Order number:** {{ $order->reference }}

@include('emails.essentials._items')

@include('emails.essentials._place')

**What happens next**

1. We check and pack your pieces.
@if($order->method === 'pickup')
2. We email you when it's ready to collect. Bring your order number.
@else
2. We send it out and email you when it's on its way.
@endif

<x-mail::button :url="$trackUrl">
Track my order
</x-mail::button>

Questions about your order or sizing? Just reply to this email and quote **{{ $order->reference }}**.

Warm regards,
**The Koje Essentials Team**
</x-mail::koje>
