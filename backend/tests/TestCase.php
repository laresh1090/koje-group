<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Carbon;

abstract class TestCase extends BaseTestCase
{
    /**
     * Pin the clock to midday UTC for the rest of the test.
     *
     * The lifecycle schedule fires touches at a configured time of day (09:00 by
     * default). A test that builds an event relative to `now()` and expects the
     * touch to be due therefore only passes when the suite happens to run after
     * that time — green in the afternoon, red in the morning. Freezing the clock
     * makes those tests assert the schedule logic instead of the wall clock.
     *
     * Laravel restores a frozen clock automatically between tests.
     */
    protected function freezeMidday(): Carbon
    {
        $now = Carbon::parse('2026-07-15 12:00:00');
        Carbon::setTestNow($now);

        return $now;
    }
}
