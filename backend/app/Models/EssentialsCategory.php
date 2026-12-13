<?php

namespace App\Models;

use App\Models\Concerns\FlushesCatalogueCache;
use App\Support\CatalogueCache;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

/**
 * A shop category within one gender (Men's Kaftans, Women's Dresses…).
 * The same name can exist for both genders, so the slug carries the gender.
 */
class EssentialsCategory extends Model
{
    use FlushesCatalogueCache;

    protected const CATALOGUE_CACHE_KEY = CatalogueCache::ESSENTIALS;

    public const GENDERS = ['men', 'women'];

    protected $fillable = ['gender', 'name', 'slug', 'position', 'is_active'];

    protected $attributes = ['is_active' => true, 'position' => 0];

    protected function casts(): array
    {
        return ['position' => 'integer', 'is_active' => 'boolean'];
    }

    protected static function booted(): void
    {
        static::saving(function (self $category) {
            if ($category->isDirty(['gender', 'name']) || blank($category->slug)) {
                $base = Str::slug("{$category->gender} {$category->name}") ?: 'category';
                $slug = $base;
                $i = 2;
                while (static::where('slug', $slug)->when($category->id, fn ($q) => $q->whereKeyNot($category->id))->exists()) {
                    $slug = "{$base}-{$i}";
                    $i++;
                }
                $category->slug = $slug;
            }
        });
    }

    /** @return HasMany<EssentialsProduct, $this> */
    public function products(): HasMany
    {
        return $this->hasMany(EssentialsProduct::class)->orderBy('position')->orderBy('id');
    }
}
