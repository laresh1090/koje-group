<x-mail::koje>
Hi {{ $order->name }},

Good news: your Koje Essentials order **{{ $order->reference }}** is on its way.

@include('emails.essentials._place')

<x-mail::button :url="$trackUrl">
Track my order
</x-mail::button>

We may call {{ $order->phone }} to arrange the drop-off. If you won't be around, reply to this email and we'll arrange another time.

Warm regards,
**The Koje Essentials Team**
</x-mail::koje>
