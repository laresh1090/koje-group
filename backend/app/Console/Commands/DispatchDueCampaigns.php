<?php

namespace App\Console\Commands;

use App\Jobs\SendCampaign;
use App\Models\Campaign;
use App\Models\CampaignRun;
use Illuminate\Console\Command;
use Illuminate\Database\QueryException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Dispatches campaigns whose scheduled send time has arrived. Runs every minute.
 *
 * Each campaign is claimed with a conditional UPDATE (scheduled -> queued) before
 * the job is dispatched, so an overlapping run of this command cannot dispatch
 * the same campaign twice — only the run whose UPDATE actually changed a row
 * proceeds. This mirrors the claim-then-send ordering in SendEventLifecycleEmails.
 */
class DispatchDueCampaigns extends Command
{
    protected $signature = 'campaigns:dispatch-due {--dry : List what would be dispatched without dispatching}';

    protected $description = 'Dispatch campaigns whose scheduled send time has arrived.';

    public function handle(): int
    {
        $now = Carbon::instance(now());
        $dispatched = 0;

        $due = Campaign::query()->due($now)->get();

        foreach ($due as $campaign) {
            if ($this->option('dry')) {
                $this->line("would dispatch [{$campaign->id}] \"{$campaign->subject}\" to {$campaign->recipient_count} recipient(s) (due {$campaign->scheduled_at->toDateTimeString()})");
                $dispatched++;

                continue;
            }

            // A scheduled campaign with no recipients would send nothing and sit
            // in "queued" forever. Fail it loudly instead so it shows in the UI.
            if ($campaign->recipient_count < 1) {
                $campaign->update(['status' => Campaign::STATUS_FAILED, 'scheduled_at' => null]);
                $this->warn("campaign [{$campaign->id}] has no recipients — marked failed.");

                continue;
            }

            // Claim it. Scoping the UPDATE to the row still being 'scheduled'
            // makes this atomic without an explicit lock.
            $claimed = DB::table('campaigns')
                ->where('id', $campaign->id)
                ->where('status', Campaign::STATUS_SCHEDULED)
                ->update([
                    'status' => Campaign::STATUS_QUEUED,
                    'scheduled_at' => null,
                    'updated_at' => $now,
                ]);

            if ($claimed === 0) {
                continue; // another sweep (or an admin) got there first
            }

            // Create the run for this occurrence. The unique
            // (campaign_id, scheduled_for) index is a second line of defence:
            // if a duplicate slips through, we roll the claim back rather than
            // send twice.
            $occurrence = $campaign->scheduled_at;

            try {
                $run = $campaign->runs()->create([
                    'status' => CampaignRun::STATUS_QUEUED,
                    'scheduled_for' => $occurrence,
                ]);
            } catch (QueryException) {
                DB::table('campaigns')->where('id', $campaign->id)->update([
                    'status' => Campaign::STATUS_SCHEDULED,
                    'scheduled_at' => $occurrence,
                    'updated_at' => $now,
                ]);

                continue;
            }

            SendCampaign::seedRunRecipients($campaign->fresh(), $run);

            SendCampaign::dispatch($campaign->fresh(), $run->fresh());
            $dispatched++;
        }

        $verb = $this->option('dry') ? 'Would dispatch' : 'Dispatched';
        $this->info("{$verb} {$dispatched} campaign(s).");

        return self::SUCCESS;
    }
}
