<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

/**
 * A uniform or bulk production quote request (see KINDS). The team prices it, makes a
 * sample, then produces and delivers; every step is moved by hand.
 */
class OriginalsBulkRequest extends Model
{
    public const STATUS_NEW = 'new';

    /** The order of the workflow, and the labels the admin sees. */
    public const STATUSES = [
        'new' => 'New',
        'contacted' => 'Contacted',
        'quoted' => 'Quote sent',
        'sampling' => 'Sample',
        'in_production' => 'In production',
        'delivered' => 'Delivered',
        'cancelled' => 'Cancelled',
    ];

    /** Which page a request came from. */
    public const KINDS = [
        'uniforms' => 'Uniforms',
        'production' => 'Bulk order',
    ];

    public const ORG_TYPES = [
        'school' => 'School',
        'corporate' => 'Company / office',
        'hospitality' => 'Hotel, restaurant or hospitality',
        'healthcare' => 'Hospital or clinic',
        'religious' => 'Church or mosque',
        'brand' => 'Fashion brand or designer',
        'retailer' => 'Boutique or retailer',
        'event' => 'Wedding, event or aso-ebi group',
        'other' => 'Other',
    ];

    /** The organisation types each page offers. */
    public const KIND_ORG_TYPES = [
        'uniforms' => ['school', 'corporate', 'hospitality', 'healthcare', 'religious', 'other'],
        'production' => ['brand', 'retailer', 'event', 'corporate', 'other'],
    ];

    /** The items each page offers. */
    public const KIND_ITEMS = [
        'uniforms' => [
            'Shirts',
            'Trousers',
            'Skirts',
            'Dresses',
            'Polo / T-shirts',
            'Blazers / jackets',
            'Native wear',
            'Aprons / chef wear',
            'Scrubs / lab coats',
            'Caps / headwear',
            'Other',
        ],
        'production' => [
            'Our own designs',
            'Aso-ebi / matching outfits',
            'Kaftans / senators',
            'Agbada',
            'Suits / tuxedos',
            'Dresses',
            'Native wear',
            'Shirts',
            'Trousers',
            'Ready-to-wear basics',
            'Other',
        ],
    ];

    /** @return array<string, string> the org types (id => label) a page offers */
    public static function orgTypesFor(string $kind): array
    {
        return array_intersect_key(self::ORG_TYPES, array_flip(self::KIND_ORG_TYPES[$kind] ?? []));
    }

    /** breakdown: counts per size; sheet: uploaded staff list; visit: we come and measure. */
    public const SIZING_METHODS = ['breakdown', 'sheet', 'visit'];

    protected $fillable = [
        'reference',
        'kind',
        'user_id',
        'organisation',
        'org_type',
        'contact_name',
        'email',
        'phone',
        'city',
        'contact_by',
        'items',
        'quantity',
        'sizing_method',
        'size_breakdown',
        'deadline',
        'budget',
        'fabric_preference',
        'colours',
        'needs_branding',
        'notes',
        'status',
        'quoted_amount',
        'currency',
        'admin_notes',
    ];

    protected $attributes = ['status' => self::STATUS_NEW, 'currency' => 'NGN', 'kind' => 'uniforms'];

    protected function casts(): array
    {
        return [
            'items' => 'array',
            'size_breakdown' => 'array',
            'quantity' => 'integer',
            'deadline' => 'date',
            'needs_branding' => 'boolean',
            'quoted_amount' => 'decimal:2',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (self $request) {
            $request->reference ??= static::newReference();
        });
    }

    /** "KB-" plus six unambiguous characters (no 0/O, 1/I). */
    public static function newReference(): string
    {
        $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

        do {
            $ref = 'KB-';
            for ($i = 0; $i < 6; $i++) {
                $ref .= $alphabet[random_int(0, strlen($alphabet) - 1)];
            }
        } while (static::where('reference', $ref)->exists());

        return $ref;
    }

    public function getRouteKeyName(): string
    {
        return 'reference';
    }

    public function statusLabel(): string
    {
        return self::STATUSES[$this->status] ?? Str::headline($this->status);
    }

    public function kindLabel(): string
    {
        return self::KINDS[$this->kind] ?? Str::headline($this->kind);
    }

    public function orgTypeLabel(): string
    {
        return self::ORG_TYPES[$this->org_type] ?? Str::headline($this->org_type);
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return HasMany<OriginalsBulkRequestFile, $this> */
    public function files(): HasMany
    {
        return $this->hasMany(OriginalsBulkRequestFile::class);
    }
}
