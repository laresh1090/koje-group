<?php

namespace App\Policies;

use App\Models\User;
use App\Models\VendorProfile;

/**
 * Ownership rules for vendor profiles.
 *
 * This is the REAL boundary — the frontend guard is a redirect for the sake of
 * the user experience and protects nothing. A missed check here is what leaks
 * one business's contact details, photos and application history to another.
 */
class VendorProfilePolicy
{
    /** How many businesses one account may run. */
    public const MAX_PER_USER = 3;

    /**
     * Admins pass every check without the individual methods being consulted.
     */
    public function before(User $user): ?bool
    {
        return $user->isAdmin() ? true : null;
    }

    public function view(User $user, VendorProfile $profile): bool
    {
        return $this->owns($user, $profile);
    }

    public function update(User $user, VendorProfile $profile): bool
    {
        return $this->owns($user, $profile);
    }

    public function delete(User $user, VendorProfile $profile): bool
    {
        return $this->owns($user, $profile);
    }

    /**
     * Whether this account may register another business.
     *
     * The cap is not about storage — it exists so that per-vendor stall limits
     * cannot be sidestepped by spinning up profiles.
     */
    public function create(User $user): bool
    {
        return VendorProfile::where('user_id', $user->id)->count() < self::MAX_PER_USER;
    }

    /**
     * A profile with no owner is claimable rather than owned — an admin created
     * it for someone who applied off-platform. It is never "yours" by default.
     */
    protected function owns(User $user, VendorProfile $profile): bool
    {
        return $profile->user_id !== null && $profile->user_id === $user->id;
    }
}
