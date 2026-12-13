<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\FormSubmissionResource;
use App\Models\Event;
use App\Models\FormDefinition;
use App\Models\FormSubmission;
use App\Models\FormSubmissionAnswer;
use App\Models\PopupVendor;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/**
 * Picking the vendors for a pop-up market, and pricing each one.
 *
 * Vendors register through the (editable) vendor form; the admin then selects
 * the ones they want and sets each one's fee. Selecting creates a popup_vendors
 * row, which is what the event's payment page checks. Unselecting flips
 * is_selected off and keeps the row, so a vendor who already paid never loses
 * that record.
 */
class AdminPopupVendorController extends Controller
{
    /**
     * Everyone who registered as a vendor, plus the current selection.
     */
    public function index(Event $event): JsonResponse
    {
        // Default form and this event's own copy alike: registrations made
        // before the copy existed must still be listed.
        $applications = FormSubmission::query()
            ->whereHas('form', fn ($q) => $q->ofKind(FormDefinition::KEY_POPUP_VENDOR))
            ->where('event_id', $event->id)
            // No `event`: it is the same event on every row, which the page
            // already has. Dropped from each row below — the resource can't
            // render an unloaded event when called through toArray().
            ->with(['answers.field.options'])
            ->latest()
            ->get();

        FormSubmissionAnswer::preloadUploads($applications->pluck('answers')->flatten());

        $vendors = $event->popupVendors()->orderBy('brand_name')->get();
        $bySubmission = $vendors->whereNotNull('form_submission_id')->keyBy('form_submission_id');

        return response()->json(['data' => [
            'applications' => $applications->map(fn (FormSubmission $s) => [
                ...collect((new FormSubmissionResource($s))->toArray(request()))->except('event')->all(),
                'brand_name' => $this->answer($s, 'brand_name'),
                'vendor' => $bySubmission->has($s->id)
                    ? $this->vendorPayload($bySubmission[$s->id])
                    : null,
            ])->values(),
            'vendors' => $vendors->map(fn (PopupVendor $v) => $this->vendorPayload($v))->values(),
        ]]);
    }

    /**
     * Select a vendor — from a registration, or typed in by hand.
     */
    public function store(Request $request, Event $event): JsonResponse
    {
        $data = $request->validate([
            'form_submission_id' => ['nullable', 'integer'],
            'brand_name' => ['required_without:form_submission_id', 'nullable', 'string', 'max:255'],
            'email' => ['required_without:form_submission_id', 'nullable', 'email', 'max:255'],
            'contact_name' => ['nullable', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:50'],
            // Naira. Set at the moment of selecting; blank or 0 means free.
            'fee' => ['nullable', 'numeric', 'min:0', 'max:99999999.99'],
        ]);

        if (! empty($data['form_submission_id'])) {
            $submission = FormSubmission::query()
                ->whereKey($data['form_submission_id'])
                ->where('event_id', $event->id)
                ->whereHas('form', fn ($q) => $q->ofKind(FormDefinition::KEY_POPUP_VENDOR))
                ->with('answers')
                ->first();

            if (! $submission) {
                throw ValidationException::withMessages([
                    'form_submission_id' => ['That vendor registration does not belong to this event.'],
                ]);
            }

            $details = [
                'brand_name' => $this->answer($submission, 'brand_name') ?: ($submission->full_name ?: 'Unnamed brand'),
                'email' => $submission->email,
                'contact_name' => $submission->full_name,
                'phone' => $this->answer($submission, 'phone'),
            ];

            if (blank($details['email'])) {
                throw ValidationException::withMessages([
                    'form_submission_id' => ['This registration has no email address, so the vendor could not pay. Add them by hand instead.'],
                ]);
            }

            $vendor = $event->popupVendors()->where('form_submission_id', $submission->id)->first()
                ?? $this->findByIdentity($event, $details['brand_name'], $details['email'])
                ?? new PopupVendor(['event_id' => $event->id]);

            $vendor->fill([...$details, 'form_submission_id' => $submission->id]);
            $submission->update(['status' => FormSubmission::STATUS_ACCEPTED]);
        } else {
            $vendor = $this->findByIdentity($event, $data['brand_name'], $data['email'])
                ?? new PopupVendor(['event_id' => $event->id]);

            $vendor->fill([
                'brand_name' => $data['brand_name'],
                'email' => $data['email'],
                'contact_name' => $data['contact_name'] ?? $vendor->contact_name,
                'phone' => $data['phone'] ?? $vendor->phone,
            ]);
        }

        // Only overwrite a fee that was actually sent, so reselecting someone
        // keeps the amount already agreed with them.
        if (array_key_exists('fee', $data)) {
            $vendor->fee = $data['fee'];
        }

        $vendor->event_id = $event->id;
        $vendor->is_selected = true;
        $vendor->selected_at = now();
        $vendor->save();

        return response()->json(['data' => $this->vendorPayload($vendor)], 201);
    }

    /**
     * Edit a selected vendor (including their fee), or take them on or off the list.
     */
    public function update(Request $request, PopupVendor $vendor): JsonResponse
    {
        $data = $request->validate([
            'is_selected' => ['sometimes', 'boolean'],
            'brand_name' => ['sometimes', 'required', 'string', 'max:255'],
            'email' => ['sometimes', 'required', 'email', 'max:255'],
            'contact_name' => ['sometimes', 'nullable', 'string', 'max:255'],
            'phone' => ['sometimes', 'nullable', 'string', 'max:50'],
            // Editable at any time. Changing it does not touch a payment that
            // already went through; it applies to the next payment attempt.
            'fee' => ['sometimes', 'nullable', 'numeric', 'min:0', 'max:99999999.99'],
        ]);

        $brand = $data['brand_name'] ?? $vendor->brand_name;
        $email = $data['email'] ?? $vendor->email;
        $clash = $vendor->event->popupVendors()
            ->where('id', '!=', $vendor->id)
            ->where('brand_key', PopupVendor::brandKey($brand))
            ->where('email', mb_strtolower(trim($email)))
            ->exists();

        if ($clash) {
            throw ValidationException::withMessages([
                'brand_name' => ['Another vendor on this list already has that brand name and email.'],
            ]);
        }

        $vendor->fill($data);

        if (($data['is_selected'] ?? null) === true && ! $vendor->getOriginal('is_selected')) {
            $vendor->selected_at = now();
        }

        $vendor->save();

        if (array_key_exists('is_selected', $data) && $vendor->submission) {
            $vendor->submission->update([
                'status' => $data['is_selected'] ? FormSubmission::STATUS_ACCEPTED : FormSubmission::STATUS_PENDING,
            ]);
        }

        return response()->json(['data' => $this->vendorPayload($vendor)]);
    }

    /**
     * Remove a vendor completely. Refused once they have paid — unselect them
     * instead, so the payment keeps something to point at.
     */
    public function destroy(PopupVendor $vendor): JsonResponse
    {
        if ($vendor->isPaid()) {
            return response()->json([
                'message' => 'This vendor has already paid, so they cannot be deleted. Unselect them instead.',
            ], 422);
        }

        $vendor->submission?->update(['status' => FormSubmission::STATUS_PENDING]);
        $vendor->delete();

        return response()->json(['message' => 'Vendor removed.']);
    }

    protected function findByIdentity(Event $event, string $brand, string $email): ?PopupVendor
    {
        return $event->popupVendors()
            ->where('brand_key', PopupVendor::brandKey($brand))
            ->where('email', mb_strtolower(trim($email)))
            ->first();
    }

    protected function answer(FormSubmission $submission, string $slug): ?string
    {
        $answer = $submission->answers->firstWhere('field_slug', $slug);

        return $answer?->value !== null ? trim($answer->value) : null;
    }

    /** @return array<string, mixed> */
    protected function vendorPayload(PopupVendor $vendor): array
    {
        return [
            'id' => $vendor->id,
            'form_submission_id' => $vendor->form_submission_id,
            'brand_name' => $vendor->brand_name,
            'contact_name' => $vendor->contact_name,
            'email' => $vendor->email,
            'phone' => $vendor->phone,
            'fee' => $vendor->fee !== null ? (float) $vendor->fee : null,
            // What they pay now: the event's vendor fee.
            'amount_due' => $vendor->amountDue(),
            'is_selected' => $vendor->is_selected,
            'selected_at' => $vendor->selected_at?->toIso8601String(),
            'paid_at' => $vendor->paid_at?->toIso8601String(),
            'amount_paid' => $vendor->amount_paid !== null ? (float) $vendor->amount_paid : null,
        ];
    }
}
