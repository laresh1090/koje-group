<?php

namespace App\Models;

use App\Contracts\MailRecipient;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Per-recipient outcome within a single run. Distinct from CampaignRecipient,
 * which is the campaign's *audience* and is unique per (campaign, email) — that
 * constraint is right for a one-shot blast but would block a recurring send.
 */
class CampaignRunRecipient extends Model implements MailRecipient
{
    public const STATUS_PENDING = 'pending';

    // Claimed by a worker and mid-send. A row only leaves pending through an
    // atomic UPDATE ... WHERE status = 'pending', so two copies of the same
    // job can never both send it.
    public const STATUS_SENDING = 'sending';

    public const STATUS_SENT = 'sent';

    public const STATUS_FAILED = 'failed';

    protected $fillable = [
        'campaign_run_id',
        'email',
        'name',
        'status',
        'sent_at',
        'error',
    ];

    protected function casts(): array
    {
        return [
            'sent_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<CampaignRun, $this>
     */
    public function run(): BelongsTo
    {
        return $this->belongsTo(CampaignRun::class, 'campaign_run_id');
    }
}
