<?php

namespace Tests\Feature;

use App\Jobs\SendCampaign;
use App\Mail\CampaignEmail;
use App\Models\Campaign;
use App\Models\CampaignRun;
use App\Models\CampaignRunRecipient;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Mail;
use RuntimeException;
use Tests\TestCase;

/**
 * A big campaign can outlive the queue's retry window, so the same SendCampaign
 * job may run on two workers at once. Nobody may get the email twice.
 */
class CampaignSendSafetyTest extends TestCase
{
    use RefreshDatabase;

    private function campaignWith(int $recipients): Campaign
    {
        $campaign = Campaign::create([
            'subject' => 'Hello',
            'body' => '<p>Body</p>',
            'audience' => Campaign::AUDIENCE_UPLOADED,
            'status' => Campaign::STATUS_DRAFT,
            'created_by' => User::factory()->create(['role' => User::ROLE_ADMIN])->id,
        ]);

        for ($i = 1; $i <= $recipients; $i++) {
            $campaign->recipients()->create(['email' => "person{$i}@example.com", 'name' => "Person {$i}"]);
        }

        return $campaign;
    }

    private function runFor(Campaign $campaign): CampaignRun
    {
        $run = $campaign->runs()->create(['status' => CampaignRun::STATUS_QUEUED]);
        SendCampaign::seedRunRecipients($campaign, $run);

        return $run->fresh();
    }

    public function test_a_recipient_another_worker_already_claimed_is_not_sent_again(): void
    {
        Mail::fake();
        $campaign = $this->campaignWith(3);
        $run = $this->runFor($campaign);

        // The race: this worker reads a batch of pending rows, then a second
        // copy of the job takes person1 before this one reaches them.
        $raced = false;
        CampaignRunRecipient::retrieved(function () use (&$raced, $run) {
            if ($raced) {
                return;
            }
            $raced = true;
            CampaignRunRecipient::where('campaign_run_id', $run->id)
                ->where('email', 'person1@example.com')
                ->toBase()
                ->update(['status' => CampaignRunRecipient::STATUS_SENT]);
        });

        (new SendCampaign($campaign, $run))->handle();

        Mail::assertSent(CampaignEmail::class, 2);
        Mail::assertNotSent(CampaignEmail::class, fn ($m) => $m->hasTo('person1@example.com'));
    }

    public function test_running_the_same_job_twice_sends_each_person_once(): void
    {
        Mail::fake();
        $campaign = $this->campaignWith(5);
        $run = $this->runFor($campaign);

        (new SendCampaign($campaign, $run))->handle();
        (new SendCampaign($campaign, $run))->handle();

        Mail::assertSent(CampaignEmail::class, 5);
        $this->assertSame(1, $campaign->fresh()->runs_count);
        $this->assertSame(5, $run->fresh()->sent_count);
    }

    public function test_a_big_list_is_sent_in_batches_that_each_queue_the_next(): void
    {
        Mail::fake();
        $campaign = $this->campaignWith(7);
        $run = $this->runFor($campaign);

        $default = SendCampaign::$batchSize;
        SendCampaign::$batchSize = 3;

        try {
            // The test queue is synchronous, so each follow-on batch runs
            // straight away inside this call.
            SendCampaign::dispatch($campaign, $run);
        } finally {
            SendCampaign::$batchSize = $default;
        }

        Mail::assertSent(CampaignEmail::class, 7);
        $this->assertSame(CampaignRun::STATUS_SENT, $run->fresh()->status);
        $this->assertSame(7, $run->fresh()->sent_count);
        $this->assertSame(1, $campaign->fresh()->runs_count);
    }

    public function test_one_batch_stops_at_its_share_and_queues_the_rest(): void
    {
        Mail::fake();
        Bus::fake();
        $campaign = $this->campaignWith(5);
        $run = $this->runFor($campaign);

        $default = SendCampaign::$batchSize;
        SendCampaign::$batchSize = 2;

        try {
            (new SendCampaign($campaign, $run))->handle();
        } finally {
            SendCampaign::$batchSize = $default;
        }

        Mail::assertSent(CampaignEmail::class, 2);
        Bus::assertDispatched(SendCampaign::class);
        $this->assertSame(3, $run->recipients()->where('status', CampaignRunRecipient::STATUS_PENDING)->count());
        $this->assertNotSame(CampaignRun::STATUS_SENT, $run->fresh()->status);
    }

    public function test_a_row_left_mid_send_by_a_dead_worker_is_reported_not_resent(): void
    {
        Mail::fake();
        $campaign = $this->campaignWith(2);
        $run = $this->runFor($campaign);

        $run->recipients()->where('email', 'person2@example.com')
            ->update(['status' => CampaignRunRecipient::STATUS_SENDING]);

        (new SendCampaign($campaign, $run))->handle();

        $this->assertDatabaseHas('campaign_run_recipients', [
            'campaign_run_id' => $run->id,
            'email' => 'person2@example.com',
            'status' => CampaignRunRecipient::STATUS_FAILED,
            'error' => 'interrupted',
        ]);
        $this->assertSame(1, $run->fresh()->sent_count);
        $this->assertSame(1, $run->fresh()->failed_count);
    }

    public function test_a_failed_admin_send_marks_its_own_run_failed(): void
    {
        // "Send" from the admin passes no run; the job opens one itself.
        $campaign = $this->campaignWith(1);
        $run = $campaign->runs()->create(['status' => CampaignRun::STATUS_SENDING]);

        (new SendCampaign($campaign))->failed(new RuntimeException('boom'));

        $this->assertSame(CampaignRun::STATUS_FAILED, $run->fresh()->status);
        $this->assertSame(Campaign::STATUS_FAILED, $campaign->fresh()->status);
    }

    public function test_the_queue_never_hands_out_a_campaign_that_is_still_sending(): void
    {
        // retry_after must outlast the job's timeout, or a long send is picked
        // up by a second worker while the first is still going.
        $timeout = (new SendCampaign($this->campaignWith(0)))->timeout;

        $this->assertGreaterThan($timeout, config('queue.connections.database.retry_after'));
    }
}
