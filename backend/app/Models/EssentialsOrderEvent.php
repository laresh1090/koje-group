<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** One step in an order's history. Written, never edited. */
class EssentialsOrderEvent extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = ['essentials_order_id', 'from_status', 'to_status', 'user_id', 'note'];

    protected function casts(): array
    {
        return ['created_at' => 'datetime'];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
