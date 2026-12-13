<?php

use App\Models\FormUpload;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Drive the multi-touch event follow-up sequence. Runs hourly so each touch
// fires within an hour of its configured time-of-day; the command is idempotent
// per (registration, email type) and only sends touches that are due + enabled.
Schedule::command('events:send-lifecycle')->hourly();

// Dispatch campaigns whose scheduled send time has arrived. Runs every minute so
// a campaign goes out close to the requested time; withoutOverlapping keeps a
// slow sweep from stacking, and the command claims each row before dispatching.
Schedule::command('campaigns:dispatch-due')->everyMinute()->withoutOverlapping();

// Evaluate campaign triggers (event registrants, newsletter cohorts, donors,
// volunteers). Hourly is enough: every trigger has a time-of-day, and each
// occurrence is claimed once via campaign_trigger_fires, so an extra sweep is a
// no-op.
Schedule::command('campaigns:fire-triggers')->hourly()->withoutOverlapping();

// Invite donors to the follow-up questionnaire once their donation has aged past
// questionnaire.invite_delay_hours. Idempotent per donation via a claimed
// questionnaire_invited_at, so an overlapping sweep cannot double-send.
Schedule::command('donations:send-questionnaire-invites')->hourly()->withoutOverlapping();

// Release stalls held by accepted vendors who never paid. Hourly, matching every
// other sweep: the deadline is a date, so hourly is precise enough, and the
// command skips anyone with a payment attempt opened in the last half hour so a
// vendor mid-checkout is never expired out from under themselves.
Schedule::command('vendors:expire-unpaid')->hourly()->withoutOverlapping();

// Offer an account to donors who have already been sent the questionnaire.
// Deliberately after the fact — a signup in front of a donation costs donations.
Schedule::command('supporters:send-account-invites')->dailyAt('10:00')->withoutOverlapping();

// Cancel Koje Essentials orders left unpaid for 24 hours. Stock is only taken
// on payment, so this frees nothing; it keeps the order desk tidy. A payment
// that still arrives later is accepted and flagged for staff.
Schedule::command('essentials:cancel-unpaid')->hourly()->withoutOverlapping();

// Deletes file uploads that were never submitted with a form (see FormUpload).
Schedule::command('model:prune', ['--model' => [FormUpload::class]])->daily();
