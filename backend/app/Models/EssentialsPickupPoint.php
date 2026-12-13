<?php

namespace App\Models;

use App\Models\Concerns\FlushesCatalogueCache;
use App\Support\CatalogueCache;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

/** A place customers can collect an order from. Managed in admin. */
class EssentialsPickupPoint extends Model
{
    use FlushesCatalogueCache;

    protected const CATALOGUE_CACHE_KEY = CatalogueCache::ESSENTIALS;

    protected $fillable = ['name', 'address', 'hours', 'fee', 'position', 'is_active'];

    protected $attributes = ['is_active' => true, 'position' => 0, 'fee' => 0];

    protected function casts(): array
    {
        return ['fee' => 'float', 'position' => 'integer', 'is_active' => 'boolean'];
    }

    /** @param  Builder<EssentialsPickupPoint>  $query */
    public function scopeActive(Builder $query): void
    {
        $query->where('is_active', true)->orderBy('position')->orderBy('id');
    }
}
