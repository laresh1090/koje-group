<x-mail::koje>
Hi {{ $user->name }},

We found **{{ $count }} {{ $count === 1 ? 'order' : 'orders' }}** placed with this email address before you had an account. Click below to add {{ $count === 1 ? 'it' : 'them' }} to My Orders.

<x-mail::button :url="$url">
Add my orders
</x-mail::button>

The link works once and expires in {{ \App\Http\Controllers\Api\EssentialsOrdersController::LINK_HOURS }} hours. If you didn't ask for this, you can ignore this email.

Warm regards,
**The Koje Essentials Team**
</x-mail::koje>
