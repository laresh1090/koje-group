<?php

namespace Tests\Feature;

use App\Mail\EventLifecycleEmail;
use App\Models\EmailScheduleSetting;
use App\Models\Event;
use App\Models\EventEmailLog;
use App\Models\User;
use App\Services\ScheduleResolver;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class ScheduleTest extends TestCase
{
    use RefreshDatabase;

    private function event(array $overrides = []): Event
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        return Event::create(array_merge([
            'title' => 'Sched Event',
            'starts_at' => now()->addDays(10)->setTime(18, 0),
            'is_published' => true,
            'created_by' => $admin->id,
        ], $overrides));
    }

    private function adminToken(): string
    {
        return User::factory()->create(['role' => User::ROLE_ADMIN])->createToken('t')->plainTextToken;
    }

    public function test_default_settings_are_seeded(): void
    {
        $this->assertSame(4, EmailScheduleSetting::count());
        $week = EmailScheduleSetting::where('type', EventEmailLog::TYPE_REMINDER_WEEK)->first();
        $this->assertSame(7, $week->offset_days);
        $this->assertSame('before', $week->offset_direction);
    }

    public function test_resolver_computes_fire_time_from_offset_and_time(): void
    {
        $event = $this->event(['starts_at' => now()->addDays(10)->setTime(18, 0)]);
        $resolved = app(ScheduleResolver::class)->forEvent($event);

        $week = $resolved[EventEmailLog::TYPE_REMINDER_WEEK];
        $fire = $week->fireTimeFor($event->starts_at, $event->ends_at);

        $this->assertSame(
            $event->starts_at->copy()->subDays(7)->setTime(9, 0)->format('Y-m-d H:i'),
            $fire->format('Y-m-d H:i')
        );
    }

    public function test_thank_you_anchors_on_event_end(): void
    {
        $event = $this->event([
            'starts_at' => now()->addDays(10)->setTime(10, 0),
            'ends_at' => now()->addDays(10)->setTime(16, 0),
        ]);
        $resolved = app(ScheduleResolver::class)->forEvent($event);

        $fire = $resolved[EventEmailLog::TYPE_THANK_YOU]->fireTimeFor($event->starts_at, $event->ends_at);

        // 1 day after the END at 10:00.
        $this->assertSame(
            $event->ends_at->copy()->addDay()->setTime(10, 0)->format('Y-m-d H:i'),
            $fire->format('Y-m-d H:i')
        );
    }

    public function test_event_override_wins_over_default(): void
    {
        $event = $this->event();
        $event->scheduleOverrides()->create([
            'type' => EventEmailLog::TYPE_REMINDER_WEEK,
            'enabled' => true, 'offset_days' => 3, 'offset_direction' => 'before', 'time_of_day' => '07:30:00',
        ]);

        $resolved = app(ScheduleResolver::class)->forEvent($event->load('scheduleOverrides'));
        $week = $resolved[EventEmailLog::TYPE_REMINDER_WEEK];

        $this->assertSame(3, (int) $week->offset_days);
        $this->assertSame('07:30:00', (string) $week->time_of_day);
    }

    public function test_disabled_touch_is_not_sent(): void
    {
        Mail::fake();
        // A week-reminder that would otherwise be due right now.
        $event = $this->event(['starts_at' => now()->addDays(7)->addMinutes(1)]);
        $event->registrations()->create(['name' => 'R', 'email' => 'r@example.com']);
        EmailScheduleSetting::where('type', EventEmailLog::TYPE_REMINDER_WEEK)->update(['enabled' => false]);

        $this->artisan('events:send-lifecycle')->assertSuccessful();

        Mail::assertNotQueued(EventLifecycleEmail::class, fn ($m) => $m->type === EventEmailLog::TYPE_REMINDER_WEEK);
    }

    public function test_touch_fires_only_after_its_configured_time(): void
    {
        Mail::fake();
        // Pinned past 09:00 so "the fire time has passed" is a property of the
        // schedule, not of when the suite runs.
        $this->freezeMidday();
        // Event 7 days + 2 hours out: default week-reminder (7 days before 09:00)
        // fire time is in the past → should send.
        $event = $this->event(['starts_at' => now()->addDays(7)->addHours(2)]);
        $event->registrations()->create(['name' => 'R', 'email' => 'r@example.com']);

        $this->artisan('events:send-lifecycle')->assertSuccessful();

        Mail::assertQueued(EventLifecycleEmail::class, fn ($m) => $m->type === EventEmailLog::TYPE_REMINDER_WEEK);
    }

    public function test_admin_can_read_and_update_global_schedule(): void
    {
        $token = $this->adminToken();

        $this->withToken($token)->getJson('/api/admin/email-schedule')
            ->assertOk()
            ->assertJsonCount(4, 'data');

        $this->withToken($token)->putJson('/api/admin/email-schedule', [
            'settings' => [
                ['type' => 'reminder_week', 'enabled' => false, 'offset_days' => 10, 'offset_direction' => 'before', 'time_of_day' => '06:45'],
            ],
        ])->assertOk();

        $week = EmailScheduleSetting::where('type', 'reminder_week')->first();
        $this->assertFalse($week->enabled);
        $this->assertSame(10, $week->offset_days);
        $this->assertSame('06:45:00', (string) $week->time_of_day);
    }

    public function test_admin_can_set_and_clear_event_override(): void
    {
        $token = $this->adminToken();
        $event = $this->event();

        // Set an override for day_of.
        $this->withToken($token)->putJson("/api/admin/events/{$event->slug}/schedule", [
            'overrides' => [
                ['type' => 'day_of', 'use_override' => true, 'enabled' => true, 'offset_days' => 0, 'offset_direction' => 'before', 'time_of_day' => '07:00'],
            ],
        ])->assertOk();

        $this->assertDatabaseHas('event_schedule_overrides', ['event_id' => $event->id, 'type' => 'day_of']);

        // Clear it.
        $this->withToken($token)->putJson("/api/admin/events/{$event->slug}/schedule", [
            'overrides' => [
                ['type' => 'day_of', 'use_override' => false],
            ],
        ])->assertOk();

        $this->assertDatabaseMissing('event_schedule_overrides', ['event_id' => $event->id, 'type' => 'day_of']);
    }
}
