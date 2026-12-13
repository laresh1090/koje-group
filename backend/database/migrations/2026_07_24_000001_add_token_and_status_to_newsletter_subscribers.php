<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('newsletter_subscribers', function (Blueprint $table) {
            $table->string('name')->nullable()->after('email');
            // Opaque token for signed confirm / unsubscribe links (no auth needed).
            $table->string('token', 64)->nullable()->unique()->after('name');
            // Double opt-in: null until the subscriber confirms via emailed link.
            $table->timestamp('confirmed_at')->nullable()->after('token');
            // Idempotency flag so the welcome email is only ever sent once.
            $table->timestamp('welcome_email_sent_at')->nullable()->after('confirmed_at');
        });
    }

    public function down(): void
    {
        Schema::table('newsletter_subscribers', function (Blueprint $table) {
            $table->dropColumn(['name', 'token', 'confirmed_at', 'welcome_email_sent_at']);
        });
    }
};
