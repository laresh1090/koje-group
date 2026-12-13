<?php

namespace App\Models;

use App\Models\Concerns\ResolvesFireTime;
use Illuminate\Database\Eloquent\Model;

/**
 * Global default schedule for one lifecycle touch type.
 */
class EmailScheduleSetting extends Model
{
    use ResolvesFireTime;

    protected $fillable = [
        'type',
        'enabled',
        'offset_days',
        'offset_direction',
        'time_of_day',
    ];

    protected function casts(): array
    {
        return [
            'enabled' => 'boolean',
            'offset_days' => 'integer',
        ];
    }
}
