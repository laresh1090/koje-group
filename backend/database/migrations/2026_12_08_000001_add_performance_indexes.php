<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Indexes for queries that otherwise scan a whole growing table.
 *
 * - newsletter_subscribers.created_at, event_donations.created_at: the hourly
 *   campaign-trigger sweep picks "everyone who joined / gave on day X".
 * - event_donations (questionnaire_invited_at, created_at): the hourly
 *   questionnaire sweep.
 * - event_registrations.created_at: the admin "all registrations" list is
 *   sorted newest first across every event.
 * - event_registrations.email: claiming a supporter account links past
 *   registrations by email (the existing unique index starts with event_id).
 * - essentials_orders.paid_at and (needs_attention, created_at), payments
 *   (status, verified_at): the shop dashboard and order desk counts.
 */
return new class extends Migration
{
    /** @var array<string, list<array{0: list<string>, 1: string}>> */
    private array $indexes = [
        'newsletter_subscribers' => [
            [['created_at'], 'newsletter_subscribers_created_at_index'],
        ],
        'event_donations' => [
            [['created_at'], 'event_donations_created_at_index'],
            [['questionnaire_invited_at', 'created_at'], 'event_donations_questionnaire_index'],
        ],
        'event_registrations' => [
            [['created_at'], 'event_registrations_created_at_index'],
            [['email'], 'event_registrations_email_index'],
        ],
        'essentials_orders' => [
            [['paid_at'], 'essentials_orders_paid_at_index'],
            [['needs_attention', 'created_at'], 'essentials_orders_attention_index'],
        ],
        'payments' => [
            [['status', 'verified_at'], 'payments_status_verified_at_index'],
        ],
    ];

    public function up(): void
    {
        foreach ($this->indexes as $table => $indexes) {
            Schema::table($table, function (Blueprint $t) use ($indexes) {
                foreach ($indexes as [$columns, $name]) {
                    $t->index($columns, $name);
                }
            });
        }
    }

    public function down(): void
    {
        foreach ($this->indexes as $table => $indexes) {
            Schema::table($table, function (Blueprint $t) use ($indexes) {
                foreach ($indexes as [, $name]) {
                    $t->dropIndex($name);
                }
            });
        }
    }
};
