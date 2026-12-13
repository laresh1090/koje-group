<?php

namespace Tests\Feature\Concerns;

use App\Models\EssentialsDeliveryZone;
use App\Models\EssentialsOrder;
use App\Models\EssentialsProduct;
use App\Models\Payment;
use App\Services\Payments\PaymentGateway;

/** Shared by the Essentials checkout and order-desk tests. */
trait EssentialsOrderHelpers
{
    /** A gateway whose verify answer the test controls. */
    protected function fakeGateway(array $verifyResult = []): void
    {
        $gateway = new class($verifyResult) implements PaymentGateway
        {
            public int $verifies = 0;

            public function __construct(protected array $verifyResult) {}

            public function name(): string
            {
                return 'fake';
            }

            public function initialize(Payment $payment, string $callbackUrl): array
            {
                return ['authorization_url' => 'https://gateway.test/pay/'.$payment->our_reference, 'reference' => $payment->our_reference];
            }

            public function verify(string $reference): array
            {
                $this->verifies++;
                $payment = Payment::where('provider_reference', $reference)->first();

                return array_merge([
                    'status' => 'success',
                    'amount' => (float) ($payment?->amount ?? 0),
                    'currency' => 'NGN',
                    'reference' => $reference,
                    'channel' => 'card',
                    'paid_at' => now()->toIso8601String(),
                    'raw' => ['fake' => true],
                ], $this->verifyResult);
            }

            public function validateWebhookSignature(string $payload, ?string $signature): bool
            {
                return true;
            }
        };

        $this->app->instance(PaymentGateway::class, $gateway);
    }

    protected function zone(): EssentialsDeliveryZone
    {
        return EssentialsDeliveryZone::where('name', 'Lagos Mainland')->firstOrFail();   // ₦3,500
    }

    protected function stock(string $slug, string $size): int
    {
        return (int) EssentialsProduct::where('slug', $slug)->first()->variants()->where('size', $size)->value('stock');
    }

    protected function order(array $extra = []): array
    {
        return [
            'items' => [
                ['slug' => 'navy-panel-kaftan', 'size' => 'M', 'color' => 'Navy', 'qty' => 2],       // ₦38,000
                ['slug' => 'teal-belted-shirt-set', 'size' => 'L', 'color' => 'Teal', 'qty' => 1],   // ₦32,000 (sale)
            ],
            'method' => 'delivery',
            'zone_id' => $this->zone()->id,
            'name' => 'Ada Obi',
            'email' => 'Ada@Example.com',
            'phone' => '08012345678',
            'address' => '1 Allen Avenue',
            'city' => 'Ikeja',
            'state' => 'Lagos',
            ...$extra,
        ];
    }

    /** Place an order and return [order, payment reference]. */
    protected function place(array $extra = []): array
    {
        $ref = $this->postJson('/api/essentials/checkout', $this->order($extra))->assertCreated()->json('data.reference');
        $order = EssentialsOrder::where('reference', $ref)->firstOrFail();

        return [$order, $order->payments()->first()->provider_reference];
    }
}
