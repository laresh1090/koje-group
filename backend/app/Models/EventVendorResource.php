<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * One file offered to the vendors of one edition.
 *
 * A row here is an OFFER, not a grant: whether a given vendor may actually take
 * the file is decided by their application state, in the policy. See
 * docs/plans/vendor-platform/03 — resources unlock once the fee is paid.
 */
class EventVendorResource extends Model
{
    public const KIND_FLYER = 'flyer';

    public const KIND_STORY_TEMPLATE = 'story_template';

    public const KIND_WHATSAPP = 'whatsapp';

    public const KIND_VIDEO = 'video';

    public const KIND_LOGO = 'logo';

    public const KIND_CAPTION_PACK = 'caption_pack';

    public const KIND_GUIDE = 'guide';

    public const KIND_OTHER = 'other';

    public const KINDS = [
        self::KIND_FLYER,
        self::KIND_STORY_TEMPLATE,
        self::KIND_WHATSAPP,
        self::KIND_VIDEO,
        self::KIND_LOGO,
        self::KIND_CAPTION_PACK,
        self::KIND_GUIDE,
        self::KIND_OTHER,
    ];

    protected $fillable = [
        'event_id',
        'media_asset_id',
        'kind',
        'title',
        'description',
        'position',
    ];

    protected $attributes = [
        'kind' => self::KIND_OTHER,
    ];

    protected function casts(): array
    {
        return [
            'position' => 'integer',
        ];
    }

    /**
     * @return BelongsTo<Event, $this>
     */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    /**
     * @return BelongsTo<MediaAsset, $this>
     */
    public function asset(): BelongsTo
    {
        return $this->belongsTo(MediaAsset::class, 'media_asset_id');
    }

    /**
     * @return HasMany<VendorResourceDownload, $this>
     */
    public function downloads(): HasMany
    {
        return $this->hasMany(VendorResourceDownload::class);
    }
}
