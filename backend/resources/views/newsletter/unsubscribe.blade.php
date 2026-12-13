@php
    $frontend = rtrim(config('app.frontend_url'), '/');
    $appName = config('app.name');
@endphp
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Newsletter · {{ $appName }}</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;600;700;800&family=Playfair+Display:wght@700&display=swap" rel="stylesheet">
    <style>
        :root { --purple:#7E3BAA; --purple2:#482771; --orange:#EB5310; --dark:#1E252F; --gray:#434343; }
        * { box-sizing: border-box; }
        body {
            margin:0; min-height:100vh; display:flex; align-items:center; justify-content:center;
            font-family:'Manrope',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;
            background:linear-gradient(135deg,#efe9ff 0%,#f3ecff 45%,#e9f2ff 100%);
            color:var(--gray); padding:24px;
        }
        .card {
            background:#fff; border-radius:18px; box-shadow:0 12px 40px rgba(72,39,113,.12);
            max-width:460px; width:100%; padding:44px 40px; text-align:center;
        }
        .logo { height:34px; margin-bottom:26px; }
        h1 { font-family:'Playfair Display',Georgia,serif; color:var(--dark); font-size:26px; margin:0 0 12px; }
        p { font-size:15px; line-height:1.6; margin:0 0 10px; color:#5b5b5b; }
        .email { font-weight:700; color:var(--purple); }
        .actions { margin-top:26px; }
        .btn {
            display:inline-block; text-decoration:none; font-weight:700; font-size:15px;
            padding:13px 30px; border-radius:50px; color:#fff; background:var(--purple);
        }
        .btn--ghost { background:transparent; color:var(--purple); border:2px solid var(--purple); }
        .muted { font-size:13px; color:#9a9a9a; margin-top:22px; }
        .emoji { font-size:40px; line-height:1; margin-bottom:8px; }
    </style>
</head>
<body>
    <div class="card">
        <a href="{{ $frontend }}"><img class="logo" src="{{ $frontend }}/assets/img/K-logo.png" alt="{{ $appName }}"></a>

        @if($state === 'unsubscribed')
            <div class="emoji">👋</div>
            <h1>You've been unsubscribed</h1>
            <p><span class="email">{{ $subscriber->email }}</span> will no longer receive our newsletter.</p>
            <p>We're sorry to see you go. If this was a mistake, you can resubscribe below.</p>
            <div class="actions">
                <a class="btn" href="{{ $subscriber->resubscribeUrl() }}">Resubscribe</a>
            </div>
        @elseif($state === 'resubscribed')
            <div class="emoji">🎉</div>
            <h1>Welcome back!</h1>
            <p><span class="email">{{ $subscriber->email }}</span> is subscribed again.</p>
            <p>You'll start receiving our updates once more.</p>
            <div class="actions">
                <a class="btn btn--ghost" href="{{ $frontend }}">Back to {{ $appName }}</a>
            </div>
        @else
            <div class="emoji">🤔</div>
            <h1>Link not recognised</h1>
            <p>This unsubscribe link is invalid or has expired. If you're still receiving unwanted emails, please contact us.</p>
            <div class="actions">
                <a class="btn btn--ghost" href="{{ $frontend }}">Back to {{ $appName }}</a>
            </div>
        @endif

        <p class="muted">© {{ date('Y') }} {{ $appName }}</p>
    </div>
</body>
</html>
