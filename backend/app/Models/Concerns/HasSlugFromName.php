<?php

namespace App\Models\Concerns;

use Illuminate\Support\Str;

/**
 * A unique slug generated from `name` when none is supplied, used as the route
 * key. Same approach as Event, for models addressed by slug in URLs.
 *
 * The slug is set once and then left alone: renaming an outfit must not break
 * links that customers have already shared.
 */
trait HasSlugFromName
{
    protected static function bootHasSlugFromName(): void
    {
        static::saving(function ($model) {
            if (blank($model->slug) && filled($model->name)) {
                $model->slug = static::uniqueSlug($model->name, $model->id);
            }
        });
    }

    public static function uniqueSlug(string $name, ?int $ignoreId = null): string
    {
        $base = Str::slug($name) ?: 'item';
        $slug = $base;
        $i = 2;

        while (static::where('slug', $slug)
            ->when($ignoreId, fn ($q) => $q->whereKeyNot($ignoreId))
            ->exists()) {
            $slug = "{$base}-{$i}";
            $i++;
        }

        return $slug;
    }

    public function getRouteKeyName(): string
    {
        return 'slug';
    }
}
