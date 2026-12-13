<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\FormDefinitionResource;
use App\Http\Resources\FormFieldResource;
use App\Models\Event;
use App\Models\FormDefinition;
use App\Models\FormField;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * The form builder: questions and their options, editable like a Google Form.
 *
 * Two things are deliberately immutable once created — a field's `slug` and an
 * option's `value`. Both are the keys stored inside answers, so editing either
 * would silently orphan every response already collected. Labels, by contrast,
 * are freely editable.
 */
class AdminFormController extends Controller
{
    public function index(): AnonymousResourceCollection
    {
        // Event copies are reached from their event, not listed here.
        return FormDefinitionResource::collection(
            FormDefinition::defaults()->orderBy('title')->get()
        );
    }

    /**
     * Which registration forms this event uses: its own copy or the default.
     */
    public function forEvent(Event $event): JsonResponse
    {
        // A normal event only has guests; a pop-up has guests and vendors.
        $kinds = collect(FormDefinition::PER_EVENT_KEYS)->filter(
            fn (string $kind) => $kind !== FormDefinition::KEY_POPUP_VENDOR
                || $event->event_type === Event::TYPE_POPUP
        );

        $rows = $kinds->map(function (string $kind) use ($event) {
            $form = FormDefinition::forEvent($event, $kind);

            return [
                'kind' => $kind,
                'customised' => $form?->event_id === $event->id,
                'form' => $form ? new FormDefinitionResource($form->load('orderedFields')) : null,
                'responses' => $form?->event_id === $event->id
                    ? $form->submissions()->count()
                    : 0,
            ];
        });

        return response()->json(['data' => $rows->values()]);
    }

    /** Give the event its own copy of a form, starting from the default. */
    public function customiseForEvent(Request $request, Event $event, string $kind): FormDefinitionResource
    {
        abort_unless(in_array($kind, FormDefinition::PER_EVENT_KEYS, true), 404);

        // Optional: questions composed while creating the event. Without them
        // the copy starts from the default's questions.
        $data = $request->validate([
            'fields' => ['nullable', 'array', 'max:100'],
            'fields.*.slug' => ['nullable', 'string', 'max:80'],
            'fields.*.label' => ['required', 'string', 'max:255'],
            'fields.*.help_text' => ['nullable', 'string', 'max:500'],
            'fields.*.placeholder' => ['nullable', 'string', 'max:255'],
            'fields.*.type' => ['required', Rule::in(FormField::TYPES)],
            'fields.*.step' => ['nullable', 'integer', 'min:1', 'max:20'],
            'fields.*.is_required' => ['boolean'],
            'fields.*.allows_other' => ['boolean'],
            'fields.*.accept' => ['nullable', Rule::in(FormField::ACCEPTS)],
            'fields.*.options' => ['array'],
            'fields.*.options.*.value' => ['nullable', 'string', 'max:80'],
            'fields.*.options.*.label' => ['required', 'string', 'max:255'],
        ]);

        return new FormDefinitionResource(
            FormDefinition::copyForEvent($event, $kind, $data['fields'] ?? null)->load('orderedFields')
        );
    }

    /**
     * Drop the event's copy and go back to the default form.
     *
     * Refused once the copy has responses: deleting it would delete them too.
     */
    public function resetForEvent(Event $event, string $kind): JsonResponse
    {
        abort_unless(in_array($kind, FormDefinition::PER_EVENT_KEYS, true), 404);

        $copy = FormDefinition::query()
            ->where('event_id', $event->id)
            ->where('base_key', $kind)
            ->first();

        if (! $copy) {
            return response()->json(['message' => 'This event already uses the default form.']);
        }

        if ($copy->submissions()->exists()) {
            return response()->json([
                'message' => 'People have already filled in this event\'s form, so it cannot be reset. Edit the questions instead.',
            ], 422);
        }

        $copy->delete();

        return response()->json(['message' => 'This event now uses the default form.']);
    }

    public function show(FormDefinition $form): FormDefinitionResource
    {
        return new FormDefinitionResource($form->load('orderedFields'));
    }

    public function update(Request $request, FormDefinition $form): FormDefinitionResource
    {
        // `key` is absent on purpose: the code resolves forms by it.
        $data = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:2000'],
            'success_title' => ['required', 'string', 'max:255'],
            'success_body' => ['nullable', 'string', 'max:2000'],
        ]);

        $form->update($data);

        return new FormDefinitionResource($form->load('orderedFields'));
    }

    public function storeField(Request $request, FormDefinition $form): JsonResponse
    {
        $data = $this->validateField($request);

        $field = DB::transaction(function () use ($form, $data, $request) {
            $field = $form->fields()->create([
                ...$data,
                'slug' => $this->uniqueSlug($form, $data['label']),
                // Only the seeder creates system fields. A question added in the
                // admin is always deletable, and never writes to a column.
                'is_system' => false,
                'maps_to' => null,
                'position' => $this->nextPosition($form, $data['step']),
            ]);

            $this->syncOptions($field, $request->input('options', []));

            return $field;
        });

        return (new FormFieldResource($field->load('options')))
            ->response()
            ->setStatusCode(201);
    }

    public function updateField(Request $request, FormField $field): FormFieldResource
    {
        $data = $this->validateField($request);

        DB::transaction(function () use ($field, $data, $request) {
            // A system field's type is fixed — the application reads its answer
            // and expects a particular shape. Everything else may change.
            if ($field->is_system) {
                unset($data['type']);
            }

            $field->update($data);

            $this->syncOptions($field, $request->input('options', []));
        });

        return new FormFieldResource($field->fresh()->load('options'));
    }

    public function destroyField(FormField $field): JsonResponse
    {
        if ($field->is_system) {
            return response()->json([
                'message' => 'This question is required by the site and cannot be deleted. You can reword it instead.',
            ], 422);
        }

        $field->delete();

        return response()->json(['message' => 'Question deleted.']);
    }

    /**
     * Persist a drag-and-drop reorder.
     *
     * The whole ordering is sent at once rather than as per-row moves, so the
     * result cannot end up half-applied if one request fails.
     */
    public function reorderFields(Request $request, FormDefinition $form): AnonymousResourceCollection
    {
        $data = $request->validate([
            'fields' => ['required', 'array'],
            'fields.*.id' => [
                'required',
                // Scoped to this form: without it, an id from another form could
                // be re-pointed into this one.
                Rule::exists('form_fields', 'id')->where('form_definition_id', $form->id),
            ],
            'fields.*.step' => ['required', 'integer', 'min:1', 'max:20'],
            'fields.*.position' => ['required', 'integer', 'min:0'],
        ]);

        DB::transaction(function () use ($data) {
            foreach ($data['fields'] as $row) {
                FormField::where('id', $row['id'])->update([
                    'step' => $row['step'],
                    'position' => $row['position'],
                ]);
            }
        });

        return FormFieldResource::collection($form->orderedFields()->get());
    }

    protected function validateField(Request $request): array
    {
        return $request->validate([
            'label' => ['required', 'string', 'max:255'],
            'help_text' => ['nullable', 'string', 'max:500'],
            'placeholder' => ['nullable', 'string', 'max:255'],
            'type' => ['required', Rule::in(FormField::TYPES)],
            'step' => ['required', 'integer', 'min:1', 'max:20'],
            'is_required' => ['boolean'],
            'allows_other' => ['boolean'],
            'accept' => ['nullable', Rule::in(FormField::ACCEPTS)],
            'options' => ['array'],
            'options.*.id' => ['nullable', 'integer', 'exists:form_field_options,id'],
            'options.*.label' => ['required', 'string', 'max:255'],
            'options.*.is_active' => ['boolean'],
        ]);
    }

    /**
     * Reconcile a field's options against the list the admin submitted.
     *
     * Options that disappear from the list are deactivated, never deleted:
     * historic answers reference them by value, and a deleted row would leave
     * those responses showing a bare slug.
     */
    protected function syncOptions(FormField $field, array $options): void
    {
        if (! $field->isChoice()) {
            // Switching a field away from a choice type retires its options
            // rather than dropping them, so switching back restores the labels.
            $field->options()->update(['is_active' => false]);

            return;
        }

        $keptIds = [];

        foreach (array_values($options) as $position => $option) {
            $existing = ! empty($option['id'])
                ? $field->options()->find($option['id'])
                : null;

            if ($existing) {
                // `value` is intentionally not updated — see the class docblock.
                $existing->update([
                    'label' => $option['label'],
                    'position' => $position,
                    'is_active' => $option['is_active'] ?? true,
                ]);
                $keptIds[] = $existing->id;

                continue;
            }

            $created = $field->options()->create([
                'value' => $this->uniqueOptionValue($field, $option['label']),
                'label' => $option['label'],
                'position' => $position,
                'is_active' => $option['is_active'] ?? true,
            ]);
            $keptIds[] = $created->id;
        }

        $field->options()->whereNotIn('id', $keptIds)->update(['is_active' => false]);
    }

    protected function uniqueSlug(FormDefinition $form, string $label): string
    {
        $base = Str::slug($label, '_') ?: 'question';
        $base = Str::limit($base, 70, '');
        $slug = $base;
        $i = 2;

        while ($form->fields()->where('slug', $slug)->exists()) {
            $slug = "{$base}_{$i}";
            $i++;
        }

        return $slug;
    }

    protected function uniqueOptionValue(FormField $field, string $label): string
    {
        $base = Str::slug($label, '_') ?: 'option';
        $base = Str::limit($base, 70, '');
        $value = $base;
        $i = 2;

        // Includes retired options: their value is still referenced by stored
        // answers, so reusing it would merge two distinct choices.
        while ($field->options()->where('value', $value)->exists()) {
            $value = "{$base}_{$i}";
            $i++;
        }

        return $value;
    }

    protected function nextPosition(FormDefinition $form, int $step): int
    {
        return (int) $form->fields()->where('step', $step)->max('position') + 1;
    }
}
