<?php

namespace App\Http\Controllers;

use Illuminate\Foundation\Auth\Access\AuthorizesRequests;

abstract class Controller
{
    /**
     * Laravel 12 ships this base class empty, so $this->authorize() is not
     * available until the trait is added here. Added for the vendor policies,
     * which are the first real ownership boundary in this codebase — every
     * other resource is either public or admin-only, where the `admin`
     * middleware alias already does the work.
     *
     * Additive: nothing that did not call authorize() is affected.
     */
    use AuthorizesRequests;
}
