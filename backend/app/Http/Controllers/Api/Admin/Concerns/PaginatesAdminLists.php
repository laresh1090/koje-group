<?php

namespace App\Http\Controllers\Api\Admin\Concerns;

/**
 * One page size for every admin list.
 *
 * The controllers previously each picked their own (20, 25, 30), so the pager
 * jumped around depending on which page you were on. Shared here so changing
 * it is one edit rather than five, and so a new admin list inherits the same
 * rhythm by default.
 */
trait PaginatesAdminLists
{
    /** Rows per page across the admin tables. */
    public const PER_PAGE = 15;
}
