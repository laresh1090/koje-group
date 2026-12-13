<x-mail::koje>
Hi {{ $order->name }},

Your order **{{ $order->reference }}** has been {{ $order->method === 'pickup' ? 'collected' : 'delivered' }}. Thank you for shopping with Koje Essentials. We hope you love your pieces.

If something doesn't fit quite right, reply to this email and we'll help you with sizing or an exchange.

<x-mail::button :url="$shopUrl">
Shop again
</x-mail::button>

Warm regards,
**The Koje Essentials Team**
</x-mail::koje>
