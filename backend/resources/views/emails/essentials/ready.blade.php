<x-mail::koje>
Hi {{ $order->name }},

Your Koje Essentials order **{{ $order->reference }}** is packed and ready to collect.

**Where:** {{ $order->place_name }}<br>
{{ $order->place_detail }}

<x-mail::button :url="$trackUrl">
Track my order
</x-mail::button>

Please bring your order number. If someone else is collecting for you, reply to this email with their name.

Warm regards,
**The Koje Essentials Team**
</x-mail::koje>
