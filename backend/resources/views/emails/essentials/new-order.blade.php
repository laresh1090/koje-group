<x-mail::koje>
**New paid order: {{ $order->reference }}**

{{ $order->name }} · {{ $order->phone }} · {{ $order->email }}

@if($order->needs_attention)
<x-mail::panel>
**Needs attention:** {{ $order->attention_note }}
</x-mail::panel>
@endif

@include('emails.essentials._items')

@include('emails.essentials._place')

@if($order->notes)
**Customer's note:** {{ $order->notes }}
@endif

<x-mail::button :url="$adminUrl">
Open the order
</x-mail::button>
</x-mail::koje>
