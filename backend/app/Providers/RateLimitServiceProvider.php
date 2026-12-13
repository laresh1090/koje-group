<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

/**
 * Throttles for the endpoints anyone can reach without logging in.
 *
 * Every public write was previously unlimited, so a script could enter
 * thousands of registrations, form responses or contact messages — filling the
 * admin lists with junk and, because each one queues mail, spending sending
 * reputation on a domain that is already fighting to stay out of spam folders.
 *
 * Keyed by IP, or by user id when signed in, so a shared office network does
 * not lock everyone out because one colleague signed up.
 *
 * The limits sit well above honest use: someone filling in a form fails
 * validation a few times at worst, and a household sharing an address still
 * gets through. They only bite on automated traffic.
 *
 * This lives in a provider rather than bootstrap/app.php because that file is
 * re-included on every application boot — a plain function there is redeclared
 * the second time the test suite boots the app, which is a fatal error.
 */
class RateLimitServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        $by = fn (Request $request) => $request->user()?->id ?: $request->ip();

        // Sign-ups, donations and form responses. Generous: several people on
        // one office connection registering together must not collide.
        RateLimiter::for('submissions', fn (Request $request) => Limit::perMinute(10)->by($by($request)));

        // Contact and newsletter. Lower — there is no honest reason to send
        // either repeatedly, and they are the classic spam targets.
        RateLimiter::for('contact', fn (Request $request) => Limit::perMinute(5)->by($by($request)));

        // Essentials order tracking: order number + email. Low, so order
        // numbers can't be guessed by brute force.
        RateLimiter::for('order-track', fn (Request $request) => Limit::perMinute(6)->by($request->ip()));

        // Credentials. The tightest, because repetition here means guessing.
        // Keyed by email AND by IP: the first caps an attack on one account,
        // the second stops one address working through many accounts, while a
        // bystander on a shared network keeps their own allowance.
        RateLimiter::for('login', fn (Request $request) => [
            Limit::perMinute(5)->by(strtolower((string) $request->input('email')).'|'.$request->ip()),
            Limit::perMinute(20)->by($request->ip()),
        ]);

        // Payment provider webhooks. Deliberately generous: providers retry
        // aggressively, and a throttled retry is a payment that silently never
        // confirms — far worse than the traffic. A limit exists at all only to
        // cap an outright flood; the signature check is the real gate.
        RateLimiter::for('webhooks', fn (Request $request) => Limit::perMinute(120)->by($request->ip()));
    }
}
