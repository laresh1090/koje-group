<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\EssentialsOrder;
use App\Models\Payment;
use App\Services\EssentialsCartPricer;
use App\Services\EssentialsPaymentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Koje Essentials checkout: price the cart, place the order and send the
 * customer to pay, then confirm the payment when they come back.
 *
 * Guests can buy; a signed-in customer's order is linked to their account.
 * The payment service is resolved inside the methods, not injected, so the
 * placeholder gateway's production guard can never 500 the quote endpoint.
 */
class EssentialsCheckoutController extends Controller
{
    /** Wrong codes one visitor may try before code checks pause. */
    public const CODE_GUESSES = 10;

    public const CODE_GUESS_MINUTES = 15;

    public function __construct(protected EssentialsCartPricer $pricer) {}

    /** Re-price the cart: called whenever the checkout page loads or changes. */
    public function quote(Request $request): JsonResponse
    {
        // Email is optional here: with it, "once per customer" codes are checked too.
        $data = $request->validate([...$this->cartRules(), 'email' => ['nullable', 'email', 'max:255']]);

        return response()->json(['data' => $this->priced($request, $data)]);
    }

    /**
     * Price the cart, with a brake on guessing discount codes: after
     * CODE_GUESSES different wrong codes from one visitor, codes are not
     * checked at all for a while. Only wrong guesses count, and the same
     * wrong code counts once, so a real customer never notices.
     */
    protected function priced(Request $request, array $data): array
    {
        $code = filled($data['code'] ?? null) ? mb_strtoupper(trim($data['code'])) : null;
        $key = 'essentials-code-guesses:'.($request->user()?->id ?: $request->ip());
        $wrong = Cache::get($key, []);

        if ($code && ! in_array($code, $wrong, true) && count($wrong) >= self::CODE_GUESSES) {
            $quote = $this->pricer->quote($data['items'], $data['method'], $data['zone_id'] ?? null, $data['pickup_id'] ?? null, null, $data['email'] ?? null);

            return [...$quote, 'code_error' => 'Too many codes tried. Please wait a few minutes and try again.'];
        }

        $quote = $this->pricer->quote($data['items'], $data['method'], $data['zone_id'] ?? null, $data['pickup_id'] ?? null, $code, $data['email'] ?? null);

        if ($code && $quote['code_error'] === EssentialsCartPricer::INVALID_CODE && ! in_array($code, $wrong, true)) {
            Cache::put($key, [...$wrong, $code], now()->addMinutes(self::CODE_GUESS_MINUTES));
        }

        return $quote;
    }

    public function checkout(Request $request): JsonResponse
    {
        $data = $request->validate([
            ...$this->cartRules(),
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255'],
            'phone' => ['required', 'string', 'min:7', 'max:40'],
            'address' => ['required_if:method,delivery', 'nullable', 'string', 'max:500'],
            'city' => ['required_if:method,delivery', 'nullable', 'string', 'max:120'],
            'state' => ['required_if:method,delivery', 'nullable', 'string', 'max:60'],
            'landmark' => ['nullable', 'string', 'max:255'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ], [
            'address.required_if' => 'Enter your delivery address.',
            'city.required_if' => 'Enter your town or city.',
        ]);

        if (blank(config('services.paystack.secret')) && app()->isProduction()) {
            throw ValidationException::withMessages([
                'payment' => ['Online payment is not available at the moment. Please contact us to place your order.'],
            ]);
        }

        $quote = $this->priced($request, $data);

        if ($quote['code_error']) {
            // Never charge a different price than the page showed: ask again.
            return response()->json([
                'message' => $quote['code_error'],
                'errors' => ['code' => [$quote['code_error']]],
                'quote' => $quote,
            ], 422);
        }

        if (! $quote['place']) {
            throw ValidationException::withMessages([
                $data['method'] === 'delivery' ? 'zone_id' : 'pickup_id' => ['Please choose where we should send your order.'],
            ]);
        }

        if ($quote['problems'] > 0) {
            // 422 with the fresh quote, so the page can show what changed.
            return response()->json([
                'message' => EssentialsCartPricer::problemMessages($quote)->first(),
                'errors' => ['items' => EssentialsCartPricer::problemMessages($quote)->all()],
                'quote' => $quote,
            ], 422);
        }

        $delivery = $data['method'] === 'delivery';

        $order = DB::transaction(function () use ($data, $quote, $delivery, $request) {
            $order = EssentialsOrder::create([
                'user_id' => $request->user('sanctum')?->id,
                'name' => $data['name'],
                'email' => $data['email'],
                'phone' => $data['phone'],
                'method' => $data['method'],
                'essentials_delivery_zone_id' => $delivery ? $quote['place']['id'] : null,
                'essentials_pickup_point_id' => $delivery ? null : $quote['place']['id'],
                'place_name' => $quote['place']['name'],
                'place_detail' => $quote['place']['detail'],
                'address' => $delivery ? $data['address'] : null,
                'city' => $delivery ? $data['city'] : null,
                'state' => $delivery ? $data['state'] : null,
                'landmark' => $delivery ? ($data['landmark'] ?? null) : null,
                'notes' => $data['notes'] ?? null,
                'subtotal' => $quote['subtotal'],
                'delivery_fee' => $quote['delivery_fee'],
                'essentials_discount_id' => $quote['discount_code']['id'] ?? null,
                'discount_code' => $quote['discount_code']['code'] ?? null,
                'discount' => $quote['discount'],
                'total' => $quote['total'],
                'currency' => $quote['currency'],
            ]);

            foreach ($quote['lines'] as $line) {
                $order->items()->create([
                    'essentials_product_id' => $line['product_id'],
                    'essentials_variant_id' => $line['variant_id'],
                    'name' => $line['name'],
                    'slug' => $line['slug'],
                    'size' => $line['size'],
                    'color' => $line['color'],
                    'image' => $line['image'],
                    'unit_price' => $line['unit_price'],
                    'qty' => $line['qty'],
                    'line_total' => $line['line_total'],
                ]);
            }

            $order->logStatus(null, EssentialsOrder::STATUS_PENDING, 'Order placed, waiting for payment.');

            return $order;
        });

        // Outside the transaction: the gateway call is a network request, and a
        // failure there leaves a pending order the abandoned-order sweep cleans up.
        $started = app(EssentialsPaymentService::class)->start(
            $order,
            rtrim((string) config('app.frontend_url'), '/').'/koje-essentials/order-complete',
        );

        return response()->json(['data' => [
            'reference' => $order->reference,
            'authorization_url' => $started['authorization_url'],
        ]], 201);
    }

    /**
     * The thank-you page calls this with the payment reference it came back
     * with. The answer comes from the provider, never from the browser.
     */
    public function verify(Request $request): JsonResponse
    {
        $data = $request->validate(['reference' => ['required', 'string', 'max:100']]);

        $payment = app(EssentialsPaymentService::class)->completeFromReference($data['reference']);
        $order = $payment?->payable;

        if (! $order instanceof EssentialsOrder) {
            return response()->json(['message' => 'We could not find that payment.'], 404);
        }

        $order->load('items');

        return response()->json(['data' => [
            'reference' => $order->reference,
            'paid' => $order->isPaid(),
            'payment_status' => $payment->status,
            'status' => $order->status,
            'method' => $order->method,
            'place_name' => $order->place_name,
            'place_detail' => $order->place_detail,
            'name' => $order->name,
            'email' => $order->email,
            'phone' => $order->phone,
            'address' => $order->address,
            'city' => $order->city,
            'state' => $order->state,
            'landmark' => $order->landmark,
            'subtotal' => (float) $order->subtotal,
            'delivery_fee' => (float) $order->delivery_fee,
            'discount' => (float) $order->discount,
            'discount_code' => $order->discount_code,
            'total' => (float) $order->total,
            'items' => $order->items->map(fn ($i) => [
                'name' => $i->name,
                'slug' => $i->slug,
                'size' => $i->size,
                'color' => $i->color,
                'image' => $i->image,
                'qty' => $i->qty,
                'line_total' => (float) $i->line_total,
            ])->all(),
            // A pending payment (e.g. bank transfer) may still go through: retry later.
            'pending' => $payment->status === Payment::STATUS_PENDING,
        ]]);
    }

    /** @return array<string, mixed> */
    protected function cartRules(): array
    {
        return [
            'items' => ['required', 'array', 'min:1', 'max:50'],
            'items.*.slug' => ['required', 'string', 'max:255'],
            'items.*.size' => ['required', 'string', 'max:10'],
            'items.*.color' => ['nullable', 'string', 'max:60'],
            'items.*.qty' => ['required', 'integer', 'min:1', 'max:50'],
            'method' => ['required', Rule::in(EssentialsOrder::METHODS)],
            'zone_id' => ['nullable', 'integer'],
            'pickup_id' => ['nullable', 'integer'],
            'code' => ['nullable', 'string', 'max:40'],
        ];
    }
}
