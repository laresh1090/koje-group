<x-mail::table>
| Item | Qty | Price |
|:-----|:---:|------:|
@foreach($items as $item)
| {{ $item->name }}<br><small>Size {{ $item->size }}{{ $item->color ? ' · '.$item->color : '' }}</small> | {{ $item->qty }} | {{ $naira($item->line_total) }} |
@endforeach
| Subtotal | | {{ $naira($order->subtotal) }} |
@if((float) $order->discount > 0)
| Discount{{ $order->discount_code ? ' ('.$order->discount_code.')' : '' }} | | −{{ $naira($order->discount) }} |
@endif
| {{ $order->method === 'pickup' ? 'Pickup' : 'Delivery' }} | | {{ (float) $order->delivery_fee > 0 ? $naira($order->delivery_fee) : 'Free' }} |
| **Total paid** | | **{{ $naira($order->total) }}** |
</x-mail::table>
<small>Prices include VAT.</small>
