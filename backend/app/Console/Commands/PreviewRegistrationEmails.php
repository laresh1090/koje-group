<?php

namespace App\Console\Commands;

use App\Mail\EventLifecycleEmail;
use App\Mail\EventRegistrationConfirmation;
use App\Mail\EventRegistrationFollowUp;
use App\Models\Event;
use App\Models\EventEmailLog;
use App\Models\EventRegistration;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Mail;

/**
 * Sends one of every registration email to the local mail catcher so the
 * rendered result can be inspected side by side.
 *
 * Local only — see handle(). Mail::send is used rather than queue() so the
 * messages arrive immediately without a worker running.
 *
 *   php artisan mail:preview-registration
 *   php artisan mail:preview-registration --to=me@example.com
 */
class PreviewRegistrationEmails extends Command
{
    protected $signature = 'mail:preview-registration
                            {--to= : Override the recipient address}';

    protected $description = 'Send every registration email to MailHog for inspection';

    public function handle(): int
    {
        // These are real templates addressed to a real registrant record. Run
        // it anywhere but local and it mails whoever is in the database.
        if (! app()->environment('local')) {
            $this->error('Refusing to run outside the local environment.');

            return self::FAILURE;
        }

        $event = Event::query()->latest('id')->first();

        if (! $event) {
            $this->error('No events in the local database — run: php artisan migrate:fresh --seed');

            return self::FAILURE;
        }

        // The registration must be persisted. Every mailable here uses
        // SerializesModels, which stores only the model's ID and reloads it
        // when the job runs — an unsaved instance has no ID, so the worker
        // fails with ModelNotFoundException instead of sending anything.
        $registration = EventRegistration::updateOrCreate(
            ['event_id' => $event->id, 'email' => $this->option('to') ?: 'preview@koje.test'],
            ['name' => 'Preview Recipient', 'phone' => '+234 800 000 0000'],
        );
        $registration->setRelation('event', $event);

        $to = $registration->email;

        $messages = [
            'Confirmation (sent immediately on registering)' => new EventRegistrationConfirmation($registration),
            'Follow-up (the standalone reminder mailable)' => new EventRegistrationFollowUp($registration),
        ];

        $lifecycleTypes = [
            EventEmailLog::TYPE_REMINDER_WEEK,
            EventEmailLog::TYPE_REMINDER_DAY,
            EventEmailLog::TYPE_DAY_OF,
            EventEmailLog::TYPE_THANK_YOU,
        ];

        foreach ($lifecycleTypes as $type) {
            $messages["Lifecycle: {$type}"] = new EventLifecycleEmail($registration, $type);
        }

        $this->newLine();
        $this->line("Event:     <info>{$event->title}</info>");
        $this->line("Recipient: <info>{$to}</info>");
        $this->newLine();

        // sendNow, not send: every mailable implements ShouldQueue, so send()
        // would hand these to the queue and a stray worker would process them
        // out of sight. sendNow renders and delivers inline, so any template
        // error surfaces here instead of landing in failed_jobs.
        foreach ($messages as $label => $mailable) {
            Mail::to($to)->sendNow($mailable);
            $this->line("  sent  <comment>{$label}</comment>");
        }

        $this->newLine();
        $this->info(count($messages).' emails sent. Open http://localhost:8025 to inspect them.');

        return self::SUCCESS;
    }
}
