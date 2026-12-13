<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class NewsletterSubscriber extends Model
{
    protected $fillable = [
        'email',
        'name',
        'token',
        'confirmed_at',
        'welcome_email_sent_at',
        'unsubscribed_at',
    ];

    protected function casts(): array
    {
        return [
            'confirmed_at' => 'datetime',
            'welcome_email_sent_at' => 'datetime',
            'unsubscribed_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (NewsletterSubscriber $subscriber) {
            if (empty($subscriber->token)) {
                $subscriber->token = self::uniqueToken();
            }
        });
    }

    /**
     * Generate a token that is guaranteed unique in the table. Used for signed
     * confirm / unsubscribe links that need no authentication.
     */
    public static function uniqueToken(): string
    {
        do {
            $token = Str::random(48);
        } while (static::where('token', $token)->exists());

        return $token;
    }

    public function isSubscribed(): bool
    {
        return is_null($this->unsubscribed_at);
    }

    /**
     * Absolute unsubscribe URL pointing at the API (public, token-signed).
     */
    public function unsubscribeUrl(): string
    {
        return rtrim(config('app.url'), '/').'/newsletter/unsubscribe/'.$this->token;
    }

    /**
     * Absolute resubscribe URL (offered on the unsubscribe confirmation page).
     */
    public function resubscribeUrl(): string
    {
        return rtrim(config('app.url'), '/').'/newsletter/resubscribe/'.$this->token;
    }
}
