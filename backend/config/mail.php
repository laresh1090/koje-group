<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Default Mailer
    |--------------------------------------------------------------------------
    |
    | This option controls the default mailer that is used to send all email
    | messages unless another mailer is explicitly specified when sending
    | the message. All additional mailers can be configured within the
    | "mailers" array. Examples of each type of mailer are provided.
    |
    */

    'default' => env('MAIL_MAILER', 'log'),

    /*
    |--------------------------------------------------------------------------
    | Mailer Configurations
    |--------------------------------------------------------------------------
    |
    | Here you may configure all of the mailers used by your application plus
    | their respective settings. Several examples have been configured for
    | you and you are free to add your own as your application requires.
    |
    | Laravel supports a variety of mail "transport" drivers that can be used
    | when delivering an email. You may specify which one you're using for
    | your mailers below. You may also add additional mailers if needed.
    |
    | Supported: "smtp", "sendmail", "mailgun", "ses", "ses-v2",
    |            "postmark", "resend", "log", "array",
    |            "failover", "roundrobin"
    |
    */

    'mailers' => [

        'smtp' => [
            'transport' => 'smtp',
            'scheme' => env('MAIL_SCHEME'),
            'url' => env('MAIL_URL'),
            'host' => env('MAIL_HOST', '127.0.0.1'),
            'port' => env('MAIL_PORT', 2525),
            'username' => env('MAIL_USERNAME'),
            'password' => env('MAIL_PASSWORD'),
            'timeout' => null,
            'local_domain' => env('MAIL_EHLO_DOMAIN', parse_url((string) env('APP_URL', 'http://localhost'), PHP_URL_HOST)),
        ],

        'ses' => [
            'transport' => 'ses',
        ],

        'postmark' => [
            'transport' => 'postmark',
            // 'message_stream_id' => env('POSTMARK_MESSAGE_STREAM_ID'),
            // 'client' => [
            //     'timeout' => 5,
            // ],
        ],

        'resend' => [
            'transport' => 'resend',
        ],

        'sendmail' => [
            'transport' => 'sendmail',
            'path' => env('MAIL_SENDMAIL_PATH', '/usr/sbin/sendmail -bs -i'),
        ],

        'log' => [
            'transport' => 'log',
            'channel' => env('MAIL_LOG_CHANNEL'),
        ],

        'array' => [
            'transport' => 'array',
        ],

        'failover' => [
            'transport' => 'failover',
            'mailers' => [
                'smtp',
                'log',
            ],
            'retry_after' => 60,
        ],

        'roundrobin' => [
            'transport' => 'roundrobin',
            'mailers' => [
                'ses',
                'postmark',
            ],
            'retry_after' => 60,
        ],

    ],

    /*
    |--------------------------------------------------------------------------
    | Global "From" Address
    |--------------------------------------------------------------------------
    |
    | You may wish for all emails sent by your application to be sent from
    | the same address. Here you may specify a name and address that is
    | used globally for all emails that are sent by your application.
    |
    */

    'from' => [
        'address' => env('MAIL_FROM_ADDRESS', 'hello@example.com'),
        'name' => env('MAIL_FROM_NAME', env('APP_NAME', 'Laravel')),
    ],

    /*
    |--------------------------------------------------------------------------
    | Internal Notification Address
    |--------------------------------------------------------------------------
    |
    | Inbound submissions (event registrations, contact messages) are BCC'd to
    | this address so the team sees them without checking the admin dashboard.
    | Accepts a comma-separated list. Leave MAIL_ADMIN_ADDRESS unset to disable
    | forwarding entirely — callers must treat an empty array as "no BCC", not
    | pass it through to a Mailable, which would fail inside the queue worker.
    |
    */

    'admin_address' => array_values(array_filter(
        array_map('trim', explode(',', (string) env('MAIL_ADMIN_ADDRESS', ''))),
        fn (string $address) => $address !== '' && filter_var($address, FILTER_VALIDATE_EMAIL) !== false,
    )),

    /*
    |--------------------------------------------------------------------------
    | Internal BCC Recipients
    |--------------------------------------------------------------------------
    |
    | Every outbound email is BCC'd to these addresses by the
    | BccInternalRecipients listener, so the team has a copy of everything the
    | app sends. Comma-separated; invalid entries are dropped rather than
    | failing a send inside the queue worker.
    |
    | BCC (not CC) so recipients never see the internal addresses. Broadcast
    | campaigns are excluded by the listener — they send one message per
    | recipient, so copying them would flood these inboxes and trip provider
    | rate limits. Campaign visibility comes from a per-run summary instead.
    |
    | Distinct from admin_address above, which is a per-mailable BCC on inbound
    | submissions only. Leave MAIL_INTERNAL_BCC unset to disable entirely.
    |
    */

    'internal_bcc' => array_values(array_filter(
        array_map('trim', explode(',', (string) env('MAIL_INTERNAL_BCC', ''))),
        fn (string $address) => $address !== '' && filter_var($address, FILTER_VALIDATE_EMAIL) !== false,
    )),

];
