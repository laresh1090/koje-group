<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * One send attempt of a campaign. A one-shot campaign has exactly one run; a
 * recurring campaign accumulates one per cycle, so sent/failed counts are
 * per-occurrence rather than a running total.
 */
class CampaignRun extends Model
{
    public const STATUS_QUEUED = 'queued';

    public const STATUS_SENDING = 'sending';

    public const STATUS_SENT = 'sent';

    public const STATUS_FAILED = 'failed';

    protected $fillable = [
        'campaign_id',
        'status',
        'scheduled_for',
        'recipient_count',
        'sent_count',
        'failed_count',
        'started_at',
        'sent_at',
    ];

    protected function casts(): array
    {
        return [
            'scheduled_for' => 'datetime',
            'started_at' => 'datetime',
            'sent_at' => 'datetime',
            'recipient_count' => 'integer',
            'sent_count' => 'integer',
            'failed_count' => 'integer',
        ];
    }

    /**
     * @return BelongsTo<Campaign, $this>
     */
    public function campaign(): BelongsTo
    {
        return $this->belongsTo(Campaign::class);
    }

    /**
     * @return HasMany<CampaignRunRecipient, $this>
     */
    public function recipients(): HasMany
    {
        return $this->hasMany(CampaignRunRecipient::class);
    }
}
