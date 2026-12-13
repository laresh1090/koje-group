<?php

namespace App\Services;

use App\Models\Event;
use App\Models\FormDefinition;
use App\Models\FormField;
use App\Models\FormSubmission;
use App\Models\FormSubmissionAnswer;
use App\Models\FormUpload;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Validates and stores a response to an admin-editable form.
 *
 * Rules are built from the field definitions at request time rather than being
 * hardcoded, which is the whole point of the builder: an admin adding a
 * required question makes it required immediately, with no deploy.
 */
class FormSubmissionHandler
{
    /**
     * @param  array<string, mixed>  $answers  keyed by field slug
     * @param  array<string, mixed>  $context  event_id, donation_id, user_id
     *
     * @throws ValidationException
     */
    public function handle(
        FormDefinition $form,
        array $answers,
        array $context = [],
        bool $validate = true,
    ): FormSubmission {
        $fields = $form->orderedFields()->get();

        // Defaults to validating, so every existing caller behaves exactly as
        // before. Only the vendor draft flow opts out: a draft is by definition
        // half-finished, and enforcing required questions on save would mean a
        // vendor could not put the application down and come back to it.
        // The rules are enforced in full when the application is submitted.
        if ($validate) {
            $this->validate($fields, $answers);
        }

        return DB::transaction(function () use ($form, $fields, $answers, $context) {
            $submission = new FormSubmission([
                'form_definition_id' => $form->id,
                'event_id' => $context['event_id'] ?? null,
                'user_id' => $context['user_id'] ?? null,
                'donation_id' => $context['donation_id'] ?? null,
            ]);

            // System fields copy their answer onto the submission itself, so the
            // account linker and the admin list can match on a real column.
            foreach ($fields as $field) {
                if (! $field->maps_to || ! in_array($field->maps_to, FormField::MAPPABLE, true)) {
                    continue;
                }
                $value = $answers[$field->slug] ?? null;
                if (is_scalar($value)) {
                    $submission->{$field->maps_to} = (string) $value;
                }
            }

            // An event field lets the visitor pick which event they are
            // responding about. An explicit context event (they arrived from a
            // donation invite) wins, because that one is verified.
            if (! $submission->event_id) {
                $submission->event_id = $this->resolveEventId($fields, $answers);
            }

            $submission->save();

            foreach ($fields as $field) {
                $this->storeAnswer($submission, $field, $answers);
            }

            return $submission->load('answers.field.options', 'event');
        });
    }

    /**
     * Run a form's rules over a set of answers without storing anything.
     *
     * Used by the vendor submit step, which validates answers that were saved
     * unvalidated as a draft. Public so that check reuses these exact rules
     * rather than growing a second, drifting copy.
     *
     * @param  array<string, mixed>  $answers  keyed by field slug
     *
     * @throws ValidationException
     */
    public function validateAnswers(FormDefinition $form, array $answers): void
    {
        $this->validate($form->orderedFields()->get(), $answers);
    }

    /**
     * @param  Collection<int, FormField>  $fields
     *
     * @throws ValidationException
     */
    protected function validate($fields, array $answers): void
    {
        $rules = [];
        $names = [];

        foreach ($fields as $field) {
            $key = $field->slug;
            $names[$key] = $field->label;

            $values = $field->isChoice()
                ? $field->options->pluck('value')->all()
                : [];

            // "Other" is not a stored option — it is a flag on the field — so it
            // has to be allowed through explicitly or every "Other" pick 422s.
            if ($field->allows_other) {
                $values[] = FormSubmissionAnswer::OTHER;
            }

            if ($field->isMulti()) {
                $rules[$key] = [$field->is_required ? 'required' : 'nullable', 'array'];
                $rules["{$key}.*"] = [Rule::in($values)];
                $names["{$key}.*"] = $field->label;
            } else {
                $rule = [$field->is_required ? 'required' : 'nullable'];

                $rule[] = match ($field->type) {
                    FormField::TYPE_EMAIL => 'email:filter',
                    FormField::TYPE_NUMBER => 'numeric',
                    FormField::TYPE_DATE => 'date',
                    // An event answer is an id, so it must not be forced to a
                    // string — doing so rejected every event the picker sent.
                    FormField::TYPE_EVENT => 'integer',
                    default => 'string',
                };

                // A file answer is the token from the upload endpoint: it must
                // be an upload for this very question, not yet used elsewhere.
                if ($field->type === FormField::TYPE_FILE) {
                    $rule[] = Rule::exists('form_uploads', 'token')
                        ->where('form_field_id', $field->id)
                        ->whereNull('form_submission_id');
                    $rules[$key] = $rule;

                    continue;
                }

                if ($field->isChoice()) {
                    $rule[] = Rule::in($values);
                } elseif ($field->type === FormField::TYPE_EVENT) {
                    $rule[] = 'exists:events,id';
                } elseif ($field->type === FormField::TYPE_TEXTAREA) {
                    $rule[] = 'max:5000';
                } elseif ($field->type !== FormField::TYPE_NUMBER && $field->type !== FormField::TYPE_DATE) {
                    $rule[] = 'max:255';
                }

                $rules[$key] = $rule;
            }

            if ($field->allows_other) {
                $rules["{$key}_other"] = ['nullable', 'string', 'max:1000'];
                $names["{$key}_other"] = $field->label.' (other)';
            }
        }

        Validator::make($answers, $rules, [], $names)->validate();
    }

    /** @param  Collection<int, FormField>  $fields */
    protected function resolveEventId($fields, array $answers): ?int
    {
        $field = $fields->firstWhere('type', FormField::TYPE_EVENT);
        if (! $field) {
            return null;
        }

        $id = $answers[$field->slug] ?? null;
        if (! $id) {
            return null;
        }

        // Only a published event may be selected. Validation proved the id
        // exists; this proves it is one the visitor could actually have seen.
        return Event::where('id', $id)->where('is_published', true)->value('id');
    }

    protected function storeAnswer(
        FormSubmission $submission,
        FormField $field,
        array $answers
    ): void {
        $raw = $answers[$field->slug] ?? null;
        $other = $field->allows_other
            ? ($answers[$field->slug.'_other'] ?? null)
            : null;

        // Store the normalised email, not what was typed. The submission column
        // is lowercased on save, and an answer row showing "Ada@X.com" beside a
        // column reading "ada@x.com" looks like two different addresses.
        if ($field->type === FormField::TYPE_EMAIL && is_string($raw)) {
            $raw = mb_strtolower(trim($raw));
        }

        $isEmpty = $raw === null || $raw === '' || $raw === [];

        // Skip questions that were left blank entirely, so the admin detail view
        // can distinguish "not answered" from "answered with nothing".
        if ($isEmpty && ! $other) {
            return;
        }

        if ($field->type === FormField::TYPE_FILE && is_string($raw)) {
            FormUpload::where('token', $raw)
                ->where('form_field_id', $field->id)
                ->whereNull('form_submission_id')
                ->update(['form_submission_id' => $submission->id]);
        }

        $submission->answers()->create([
            // Copied, not just referenced: these are the words the respondent
            // actually saw, and they must survive the question being reworded.
            'form_field_id' => $field->id,
            'field_slug' => $field->slug,
            'field_label' => $field->label,
            'field_type' => $field->type,
            'value' => is_array($raw) ? null : ($isEmpty ? null : (string) $raw),
            'values' => is_array($raw) ? array_values($raw) : null,
            'other_value' => $other ?: null,
        ]);
    }
}
