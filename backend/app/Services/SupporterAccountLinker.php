<?php

namespace App\Services;

use App\Models\EventDonation;
use App\Models\EventRegistration;
use App\Models\FormSubmission;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;

/**
 * Attaches a user to every supporter record already carrying their email.
 *
 * This is the payoff of storing email on donations, questionnaires, volunteer
 * applications and registrations: when someone finally creates an account, their
 * whole history joins up. Without the email key there would be nothing to match
 * on and the history would be unrecoverable.
 *
 * Only rows with a null user_id are touched, so re-running is harmless and a row
 * already attached to a different account is never reassigned.
 */
class SupporterAccountLinker
{
    /**
     * @return array<string, int> counts of rows linked, per record type
     */
    public function link(User $user): array
    {
        $email = mb_strtolower(trim($user->email));

        // Questionnaire responses and volunteer applications are both rows in
        // form_submissions now, so one call covers what used to be two tables.
        return [
            'donations' => $this->attach(EventDonation::class, $email, $user->id),
            'form_submissions' => $this->attach(FormSubmission::class, $email, $user->id),
            'registrations' => $this->attach(EventRegistration::class, $email, $user->id),
        ];
    }

    /**
     * @param  class-string<Model>  $model
     */
    private function attach(string $model, string $email, int $userId): int
    {
        return $model::query()
            ->whereNull('user_id')
            // A plain match, not LOWER(email): wrapping the column stops MySQL
            // using its email index and scans the whole table. All three
            // tables store addresses lowercased on save, and MySQL's default
            // collation ignores case for any older row anyway.
            ->where('email', $email)
            ->update(['user_id' => $userId]);
    }
}
