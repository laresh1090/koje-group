@if($order->method === 'pickup')
**Pickup point:** {{ $order->place_name }}<br>
{{ $order->place_detail }}
@else
**Delivering to:** {{ $order->name }}<br>
{{ $order->address }}, {{ $order->city }}, {{ $order->state }}
@if($order->landmark)
<br>Landmark: {{ $order->landmark }}
@endif

@if($order->place_name)
**Delivery area:** {{ $order->place_name }}{{ $order->place_detail ? ' ('.$order->place_detail.')' : '' }}
@endif
@endif
