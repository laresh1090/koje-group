<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** One line of an order, copied from the product as it was when ordered. */
class EssentialsOrderItem extends Model
{
    protected $fillable = [
        'essentials_order_id', 'essentials_product_id', 'essentials_variant_id',
        'name', 'slug', 'size', 'color', 'image', 'unit_price', 'qty', 'qty_taken', 'line_total',
    ];

    protected function casts(): array
    {
        return ['unit_price' => 'decimal:2', 'line_total' => 'decimal:2', 'qty' => 'integer', 'qty_taken' => 'integer'];
    }

    /** @return BelongsTo<EssentialsOrder, $this> */
    public function order(): BelongsTo
    {
        return $this->belongsTo(EssentialsOrder::class, 'essentials_order_id');
    }

    /** @return BelongsTo<EssentialsVariant, $this> */
    public function variant(): BelongsTo
    {
        return $this->belongsTo(EssentialsVariant::class, 'essentials_variant_id');
    }
}
