<?php

use App\Http\Middleware\EnsureUserIsAdmin;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->alias([
            'admin' => EnsureUserIsAdmin::class,
        ]);

        // Laravel defaults this to `fn () => route('login')`. This backend is
        // JSON-only and has no `login` route, so an unauthenticated request that
        // omits `Accept: application/json` died with a 500 ("Route [login] not
        // defined") instead of a clean 401. Returning null leaves the
        // AuthenticationException unredirected, which renders as 401.
        $middleware->redirectGuestsTo(fn () => null);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // This backend serves JSON only and has no `login` route. A request to a
        // protected /api/* route without `Accept: application/json` would other-
        // wise make Laravel try to redirect to route [login] and die with a 500
        // ("Route [login] not defined") instead of returning a clean 401.
        $exceptions->shouldRenderJsonWhen(
            fn ($request) => $request->is('api/*') || $request->expectsJson()
        );
    })->create();
