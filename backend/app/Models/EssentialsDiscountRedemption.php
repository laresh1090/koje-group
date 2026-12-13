<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** One paid order that used a discount code. Written when payment is confirmed. */
class EssentialsDiscountRedemption extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = ['essentials_discount_id', 'essentials_order_id', 'email', 'amount'];

    protected function casts(): array
    {
        return ['amount' => 'float', 'created_at' => 'datetime'];
    }

    /** @return BelongsTo<EssentialsOrder, $this> */
    public function order(): BelongsTo
    {
        return $this->belongsTo(EssentialsOrder::class, 'essentials_order_id');
    }
}
