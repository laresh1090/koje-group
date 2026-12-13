<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class FormField extends Model
{
    use HasFactory;

    public const TYPE_TEXT = 'text';

    public const TYPE_TEXTAREA = 'textarea';

    public const TYPE_EMAIL = 'email';

    public const TYPE_TEL = 'tel';

    public const TYPE_NUMBER = 'number';

    public const TYPE_DATE = 'date';

    public const TYPE_SELECT = 'select';

    public const TYPE_RADIO = 'radio';

    public const TYPE_CHECKBOX = 'checkbox';

    /** A picker of the site's published events, populated at render time. */
    public const TYPE_EVENT = 'event';

    /** A file the respondent uploads; the answer is a form_uploads token. */
    public const TYPE_FILE = 'file';

    /** What a file question accepts. */
    public const ACCEPT_IMAGES = 'images';

    public const ACCEPT_DOCUMENTS = 'documents';

    public const ACCEPT_BOTH = 'both';

    public const ACCEPTS = [self::ACCEPT_IMAGES, self::ACCEPT_DOCUMENTS, self::ACCEPT_BOTH];

    /** Largest upload, in kilobytes. */
    public const MAX_FILE_KB = 5120;

    public const TYPES = [
        self::TYPE_TEXT,
        self::TYPE_TEXTAREA,
        self::TYPE_EMAIL,
        self::TYPE_TEL,
        self::TYPE_NUMBER,
        self::TYPE_DATE,
        self::TYPE_SELECT,
        self::TYPE_RADIO,
        self::TYPE_CHECKBOX,
        self::TYPE_EVENT,
        self::TYPE_FILE,
    ];

    /** Types whose answer is a list, not a scalar. */
    public const MULTI_TYPES = [self::TYPE_CHECKBOX];

    /** Types that draw their answers from form_field_options. */
    public const CHOICE_TYPES = [
        self::TYPE_SELECT,
        self::TYPE_RADIO,
        self::TYPE_CHECKBOX,
    ];

    /**
     * Columns on form_submissions that a system field may copy its answer into.
     * Anything outside this list is ignored by the submit handler, so a bad
     * maps_to value can never write to an arbitrary column.
     */
    public const MAPPABLE = ['full_name', 'email'];

    protected $fillable = [
        'form_definition_id',
        'slug',
        'label',
        'help_text',
        'placeholder',
        'type',
        'step',
        'position',
        'is_required',
        'allows_other',
        'is_system',
        'maps_to',
        'accept',
    ];

    protected function casts(): array
    {
        return [
            'is_required' => 'boolean',
            'allows_other' => 'boolean',
            'is_system' => 'boolean',
            'step' => 'integer',
            'position' => 'integer',
        ];
    }

    public function form(): BelongsTo
    {
        return $this->belongsTo(FormDefinition::class, 'form_definition_id');
    }

    public function options(): HasMany
    {
        return $this->hasMany(FormFieldOption::class)->orderBy('position');
    }

    public function isChoice(): bool
    {
        return in_array($this->type, self::CHOICE_TYPES, true);
    }

    public function isMulti(): bool
    {
        return in_array($this->type, self::MULTI_TYPES, true);
    }

    /** Upload rules for a file question, from what it accepts. */
    public function fileRules(): array
    {
        $mimes = match ($this->accept) {
            self::ACCEPT_IMAGES => 'jpg,jpeg,png,webp',
            self::ACCEPT_DOCUMENTS => 'pdf,doc,docx',
            default => 'jpg,jpeg,png,webp,pdf,doc,docx',
        };

        return ["mimes:{$mimes}", 'max:'.self::MAX_FILE_KB];
    }
}
