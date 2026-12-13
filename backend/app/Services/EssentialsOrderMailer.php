<?php

namespace App\Services;

use App\Mail\EssentialsOrderEmail;
use App\Models\EssentialsOrder;
use App\Models\EssentialsSetting;
use Illuminate\Support\Facades\Mail;

/**
 * Sends the order emails, each at most once per order.
 *
 * Call it inside the transaction that changed the order, with the order row
 * locked: the email is claimed in `emails_sent` first and only then queued
 * (after commit), so a repeated webhook or a status moved back and forth
 * never sends the same email twice.
 */
class EssentialsOrderMailer
{
    /** Which emails a status triggers. */
    public const FOR_STATUS = [
        'paid' => ['confirmed', 'new_order'],
        'shipped' => ['shipped'],
        'ready' => ['ready'],
        'delivered' => ['completed'],
        'collected' => ['completed'],
    ];

    public function forStatus(EssentialsOrder $order, string $status): void
    {
        foreach (self::FOR_STATUS[$status] ?? [] as $type) {
            $this->send($order, $type);
        }
    }

    public function send(EssentialsOrder $order, string $type): bool
    {
        $to = $type === 'new_order' ? EssentialsSetting::ordersEmail() : $order->email;
        $sent = $order->emails_sent ?? [];

        if (! $to || isset($sent[$type])) {
            return false;
        }

        $sent[$type] = now()->toIso8601String();
        $order->forceFill(['emails_sent' => $sent])->save();

        Mail::to($to)->queue(new EssentialsOrderEmail($order, $type));

        return true;
    }
}
