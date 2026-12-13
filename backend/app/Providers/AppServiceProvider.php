<?php

namespace App\Providers;

use App\Services\Payments\PaymentGateway;
use App\Services\Payments\PaystackGateway;
use App\Services\Payments\PlaceholderGateway;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        // Which payment provider the app uses. THE ONLY PLACE this is decided.
        //
        // Falls back to the placeholder while there are no Paystack credentials,
        // so the whole payment flow is buildable and testable before any keys
        // exist. Setting PAYSTACK_SECRET_KEY is the entire switch — no code
        // change, no branching on environment anywhere else, which is the same
        // rule the mail transport already follows.
        //
        // PlaceholderGateway refuses to construct in production, so a missing
        // key there is a loud failure rather than a system that silently
        // confirms payments nobody made.
        $this->app->bind(PaymentGateway::class, function () {
            return filled(config('services.paystack.secret'))
                ? new PaystackGateway
                : new PlaceholderGateway;
        });
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // BccInternalRecipients is picked up by Laravel's event auto-discovery
        // (it lives in app/Listeners and type-hints MessageSending). Do NOT also
        // register it explicitly here — it would then run twice per message, and
        // because the first pass strips the campaign marker header, the second
        // pass would mistake a campaign for ordinary mail and BCC it anyway.
    }
}
