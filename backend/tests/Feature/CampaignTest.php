<?php

namespace Tests\Feature;

use App\Jobs\SendCampaign;
use App\Mail\CampaignEmail;
use App\Models\Campaign;
use App\Models\CampaignRecipient;
use App\Models\CampaignRunRecipient;
use App\Models\NewsletterSubscriber;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class CampaignTest extends TestCase
{
    use RefreshDatabase;

    private function adminToken(): string
    {
        return User::factory()->create(['role' => User::ROLE_ADMIN])->createToken('t')->plainTextToken;
    }

    public function test_newsletter_campaign_snapshots_active_subscribers(): void
    {
        NewsletterSubscriber::create(['email' => 'a@example.com']);
        NewsletterSubscriber::create(['email' => 'b@example.com']);
        NewsletterSubscriber::create(['email' => 'gone@example.com', 'unsubscribed_at' => now()]);

        $res = $this->withToken($this->adminToken())->postJson('/api/admin/campaigns', [
            'subject' => 'Hello', 'body' => 'World', 'audience' => 'newsletter',
        ])->assertCreated();

        $campaign = Campaign::find($res->json('data.id'));
        // Only the 2 active subscribers are snapshotted.
        $this->assertSame(2, $campaign->recipient_count);
        $this->assertDatabaseMissing('campaign_recipients', ['email' => 'gone@example.com']);
    }

    public function test_uploaded_campaign_imports_csv_recipients(): void
    {
        $token = $this->adminToken();

        $res = $this->withToken($token)->postJson('/api/admin/campaigns', [
            'subject' => 'Blast', 'body' => 'Hi', 'audience' => 'uploaded',
        ])->assertCreated();
        $id = $res->json('data.id');

        $csv = "email,name\nx@example.com,X\ny@example.com,Y\nx@example.com,Dup\nbad,Nope\n";
        $file = UploadedFile::fake()->createWithContent('list.csv', $csv);

        $this->withToken($token)->post("/api/admin/campaigns/{$id}/recipients", ['file' => $file])
            ->assertOk()
            ->assertJsonPath('imported', 2)
            ->assertJsonPath('skipped', 1);

        $this->assertSame(2, Campaign::find($id)->recipient_count);
    }

    public function test_send_dispatches_job_and_marks_queued(): void
    {
        Bus::fake();
        $token = $this->adminToken();
        NewsletterSubscriber::create(['email' => 'a@example.com']);

        $id = $this->withToken($token)->postJson('/api/admin/campaigns', [
            'subject' => 'Hi', 'body' => 'There', 'audience' => 'newsletter',
        ])->json('data.id');

        $this->withToken($token)->postJson("/api/admin/campaigns/{$id}/send")->assertOk();

        $this->assertSame(Campaign::STATUS_QUEUED, Campaign::find($id)->status);
        Bus::assertDispatched(SendCampaign::class);
    }

    public function test_subscriber_lookups_stay_correct_across_chunk_boundaries(): void
    {
        Mail::fake();
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $campaign = Campaign::create([
            'subject' => 'News', 'body' => 'Body', 'audience' => 'newsletter',
            'status' => Campaign::STATUS_DRAFT, 'created_by' => $admin->id,
        ]);

        // Recipients are walked in chunks of 200, and subscriber state is now
        // read per chunk rather than preloaded whole. Crossing that boundary is
        // what would break if the lookup were scoped wrongly, so span it: 250
        // recipients, every fifth one unsubscribed.
        $expectedSent = 0;
        $expectedFailed = 0;

        for ($i = 0; $i < 250; $i++) {
            $email = "person{$i}@example.com";
            $optedOut = $i % 5 === 0;

            NewsletterSubscriber::create([
                'email' => $email,
                'unsubscribed_at' => $optedOut ? now() : null,
            ]);
            $campaign->recipients()->create(['email' => $email, 'status' => 'pending']);

            $optedOut ? $expectedFailed++ : $expectedSent++;
        }

        $campaign->update(['recipient_count' => 250]);

        (new SendCampaign($campaign))->handle();

        $campaign->refresh();

        // Every opted-out address suppressed, in both chunks — not just the
        // first — and everyone else delivered.
        $this->assertSame($expectedSent, $campaign->sent_count);
        $this->assertSame($expectedFailed, $campaign->failed_count);
        Mail::assertSent(CampaignEmail::class, $expectedSent);

        $run = $campaign->runs()->latest('id')->first();

        // person245 sits past the 200-row boundary: it is suppressed only if
        // the second chunk looked its subscriber row up too.
        $this->assertSame(
            CampaignRunRecipient::STATUS_FAILED,
            $run->recipients()->where('email', 'person245@example.com')->value('status')
        );
        $this->assertSame(
            CampaignRunRecipient::STATUS_SENT,
            $run->recipients()->where('email', 'person246@example.com')->value('status')
        );
    }

    public function test_send_job_delivers_and_suppresses_unsubscribed(): void
    {
        Mail::fake();
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $campaign = Campaign::create([
            'subject' => 'News', 'body' => 'Body', 'audience' => 'newsletter',
            'status' => Campaign::STATUS_DRAFT, 'created_by' => $admin->id,
        ]);
        // active + unsubscribed recipients on the campaign list
        NewsletterSubscriber::create(['email' => 'good@example.com']);
        $campaign->recipients()->create(['email' => 'good@example.com', 'status' => 'pending']);
        NewsletterSubscriber::create(['email' => 'left@example.com', 'unsubscribed_at' => now()]);
        $campaign->recipients()->create(['email' => 'left@example.com', 'status' => 'pending']);
        $campaign->update(['recipient_count' => 2]);

        (new SendCampaign($campaign))->handle();

        $campaign->refresh();
        $this->assertSame(Campaign::STATUS_SENT, $campaign->status);
        $this->assertSame(1, $campaign->sent_count);
        $this->assertSame(1, $campaign->failed_count); // the unsubscribed one
        Mail::assertSent(CampaignEmail::class, 1);

        // Per-recipient outcomes live on the run's ledger; campaign_recipients
        // stays the untouched audience list so it can be reused by a later run.
        $run = $campaign->runs()->latest('id')->first();
        $this->assertNotNull($run);
        $this->assertSame(
            CampaignRunRecipient::STATUS_FAILED,
            $run->recipients()->where('email', 'left@example.com')->first()->status
        );
        $this->assertSame(
            CampaignRunRecipient::STATUS_SENT,
            $run->recipients()->where('email', 'good@example.com')->first()->status
        );
        $this->assertSame(
            CampaignRecipient::STATUS_PENDING,
            CampaignRecipient::where('email', 'left@example.com')->first()->status,
            'the stored audience list is not mutated by a send'
        );
    }

    public function test_non_admin_cannot_create_campaign(): void
    {
        $token = User::factory()->create(['role' => User::ROLE_USER])->createToken('t')->plainTextToken;

        $this->withToken($token)->postJson('/api/admin/campaigns', [
            'subject' => 'x', 'body' => 'y', 'audience' => 'newsletter',
        ])->assertForbidden();
    }
}
