{{--
    Internal-only digest for a finished campaign run. Not sent to subscribers,
    so it carries no unsubscribe link — the recipients are the team addresses in
    config('mail.internal_bcc').
--}}
<x-mail::koje reason="You're receiving this because you're listed as an internal recipient for {{ config('app.name') }}.">
# Campaign sent

**{{ $campaign->subject }}**

<x-mail::table>
| Result     | Count |
|:-----------|------:|
| Delivered  | {{ $run->sent_count }} |
| Failed     | {{ $run->failed_count }} |
| Total      | {{ $run->recipient_count }} |
</x-mail::table>

Finished {{ optional($run->sent_at)->format('j M Y, g:ia') ?? 'just now' }}.

@if($run->failed_count > 0)
Failed recipients are listed against this run in the admin dashboard, with the
reason recorded per address. Unsubscribed addresses are counted as failed.
@endif

— **{{ config('app.name') }}**
</x-mail::koje>
