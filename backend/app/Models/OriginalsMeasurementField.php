<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

/**
 * One measurement the order form asks for. Admin-editable.
 *
 * Orders store values under `key`, never the label, so a field can be renamed
 * without breaking old orders.
 */
class OriginalsMeasurementField extends Model
{
    public const GROUPS = ['Upper body', 'Lower body', 'Lengths'];

    protected $fillable = ['key', 'label', 'group', 'how_to', 'applies_to', 'position', 'is_active'];

    protected $attributes = ['is_active' => true, 'position' => 0];

    protected function casts(): array
    {
        return ['applies_to' => 'array', 'position' => 'integer', 'is_active' => 'boolean'];
    }

    /** @param  Builder<OriginalsMeasurementField>  $query */
    public function scopeActive(Builder $query): void
    {
        $query->where('is_active', true)->orderBy('position')->orderBy('id');
    }

    public function appliesTo(string $gender): bool
    {
        return in_array($gender, $this->applies_to ?? [], true);
    }
}
