<?php

namespace App\Policies;

use App\Models\User;
use App\Models\VendorApplication;

/**
 * Ownership rules for vendor applications.
 *
 * Ownership is inherited from the profile: the business applies, so whoever owns
 * the business owns its applications.
 */
class VendorApplicationPolicy
{
    public function before(User $user): ?bool
    {
        return $user->isAdmin() ? true : null;
    }

    public function view(User $user, VendorApplication $application): bool
    {
        return $this->owns($user, $application);
    }

    /**
     * Editing is ownership AND an editable state: once an application is under
     * review, changing the answers underneath the reviewer would make the
     * decision meaningless.
     */
    public function update(User $user, VendorApplication $application): bool
    {
        return $this->owns($user, $application) && $application->isEditable();
    }

    public function submit(User $user, VendorApplication $application): bool
    {
        return $this->owns($user, $application)
            && $application->status === VendorApplication::STATUS_DRAFT;
    }

    /**
     * A vendor may pull out any time before it is already over.
     */
    public function withdraw(User $user, VendorApplication $application): bool
    {
        return $this->owns($user, $application) && ! $application->isTerminal();
    }

    protected function owns(User $user, VendorApplication $application): bool
    {
        $profile = $application->relationLoaded('profile')
            ? $application->profile
            : $application->profile()->first();

        return $profile?->user_id !== null && $profile->user_id === $user->id;
    }
}
