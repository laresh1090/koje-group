<?php

namespace App\Http\Controllers;

use App\Models\NewsletterSubscriber;
use Illuminate\Http\Request;
use Illuminate\View\View;

/**
 * Handles token-signed newsletter unsubscribe / resubscribe links clicked from
 * within emails. Returns a friendly HTML page (this lives on the web routes, not
 * the JSON API).
 */
class NewsletterUnsubscribeController extends Controller
{
    public function unsubscribe(string $token): View
    {
        $subscriber = NewsletterSubscriber::where('token', $token)->first();

        if (! $subscriber) {
            return view('newsletter.unsubscribe', ['state' => 'invalid']);
        }

        if ($subscriber->isSubscribed()) {
            $subscriber->forceFill(['unsubscribed_at' => now()])->save();
        }

        return view('newsletter.unsubscribe', [
            'state' => 'unsubscribed',
            'subscriber' => $subscriber,
        ]);
    }

    public function resubscribe(Request $request, string $token): View
    {
        $subscriber = NewsletterSubscriber::where('token', $token)->first();

        if (! $subscriber) {
            return view('newsletter.unsubscribe', ['state' => 'invalid']);
        }

        $subscriber->forceFill(['unsubscribed_at' => null])->save();

        return view('newsletter.unsubscribe', [
            'state' => 'resubscribed',
            'subscriber' => $subscriber,
        ]);
    }
}
