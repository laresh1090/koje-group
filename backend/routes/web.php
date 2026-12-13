<?php

use App\Http\Controllers\NewsletterUnsubscribeController;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Storage;

Route::get('/', function () {
    return view('welcome');
});

// Token-signed newsletter unsubscribe / resubscribe links (clicked from emails).
Route::get('/newsletter/unsubscribe/{token}', [NewsletterUnsubscribeController::class, 'unsubscribe'])
    ->name('newsletter.unsubscribe');
Route::get('/newsletter/resubscribe/{token}', [NewsletterUnsubscribeController::class, 'resubscribe'])
    ->name('newsletter.resubscribe');

// Uploaded images (/storage/...). Normally the web server serves these straight
// from public/storage, but on hosting where the site's root is not public/
// those requests reach Laravel instead — so serve them from the public disk.
Route::get('/storage/{path}', function (string $path) {
    abort_if(str_contains($path, '..'), 404);
    abort_unless(Storage::disk('public')->exists($path), 404);

    return Storage::disk('public')->response($path, null, [
        'Cache-Control' => 'public, max-age=31536000, immutable',
    ]);
})->where('path', '.*')->withoutMiddleware('web')->name('storage.public');
