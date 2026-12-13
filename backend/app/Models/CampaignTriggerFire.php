<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Idempotency ledger for triggers. A row is inserted (claimed) before the run is
 * dispatched; the unique (trigger, fire_key) constraint means a concurrent sweep
 * loses the race and skips, so a trigger fires at most once per occurrence.
 */
class CampaignTriggerFire extends Model
{
    protected $fillable = [
        'campaign_trigger_id',
        'fire_key',
        'campaign_run_id',
        'fired_at',
    ];

    protected function casts(): array
    {
        return [
            'fired_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<CampaignTrigger, $this>
     */
    public function trigger(): BelongsTo
    {
        return $this->belongsTo(CampaignTrigger::class, 'campaign_trigger_id');
    }

    /**
     * @return BelongsTo<CampaignRun, $this>
     */
    public function run(): BelongsTo
    {
        return $this->belongsTo(CampaignRun::class, 'campaign_run_id');
    }
}
