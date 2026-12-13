<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\NewsletterWelcome;
use App\Models\NewsletterSubscriber;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;

class NewsletterController extends Controller
{
    /**
     * Subscribe an email address to the newsletter. Idempotent — re-subscribing
     * an existing (or previously unsubscribed) address just refreshes it. A
     * welcome email is queued the first time an address becomes an active
     * subscriber (and again if it re-subscribes after unsubscribing).
     */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email', 'max:255'],
            'name' => ['nullable', 'string', 'max:255'],
        ]);

        $subscriber = NewsletterSubscriber::firstOrNew(['email' => $data['email']]);

        $wasUnsubscribed = $subscriber->exists && ! $subscriber->isSubscribed();
        $isNew = ! $subscriber->exists;

        if (! empty($data['name'])) {
            $subscriber->name = $data['name'];
        }
        $subscriber->unsubscribed_at = null;
        // Re-subscribing after an unsubscribe re-arms the welcome email.
        if ($wasUnsubscribed) {
            $subscriber->welcome_email_sent_at = null;
        }
        $subscriber->save();

        // Send the welcome once per active subscription lifecycle (new sign-up
        // or a fresh re-subscribe), never to an already-active subscriber.
        if (($isNew || $wasUnsubscribed) && is_null($subscriber->welcome_email_sent_at)) {
            Mail::to($subscriber->email)->queue(new NewsletterWelcome($subscriber));
            $subscriber->forceFill(['welcome_email_sent_at' => now()])->save();
        }

        return response()->json([
            'message' => 'Thanks for subscribing! You\'re on the list.',
            'subscriber' => $subscriber,
        ], $isNew ? 201 : 200);
    }
}
