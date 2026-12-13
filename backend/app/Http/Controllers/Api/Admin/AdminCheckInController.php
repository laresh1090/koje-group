<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Models\EventCheckIn;
use App\Models\EventRegistration;
use App\Models\FormDefinition;
use App\Models\FormSubmission;
use App\Models\VendorApplication;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/**
 * Event-day check-in for all three parties.
 *
 * Built around one assumption: the venue wifi will fail. The scanner sends a
 * batch and gets a per-row result, so the frontend can queue scans locally and
 * sync them when the signal returns. A check-in tool that dies without a network
 * is abandoned within the hour and the team goes back to a printed list.
 *
 * Manual search exists for the same reason — phones die and screenshots blur.
 */
class AdminCheckInController extends Controller
{
    /**
     * Everyone expected at this event, with their current check-in state.
     *
     * Loaded once so the scanner page can search offline against a local copy.
     */
    public function roster(Request $request, Event $event): JsonResponse
    {
        $type = $request->query('type');

        $rows = collect();

        if (! $type || $type === 'vendor') {
            $rows = $rows->concat(
                VendorApplication::query()
                    ->where('event_id', $event->id)
                    ->whereIn('status', [
                        VendorApplication::STATUS_PAID,
                        VendorApplication::STATUS_CONFIRMED,
                    ])
                    ->with('profile')
                    ->get()
                    ->map(fn (VendorApplication $a) => [
                        'type' => 'vendor',
                        'id' => $a->id,
                        'name' => $a->profile?->business_name,
                        'detail' => trim(($a->profile?->contact_name ?? '').' · '.($a->stall_number ? "Stall {$a->stall_number}" : 'Stall TBC')),
                        'email' => $a->profile?->email,
                    ])
            );
        }

        if (! $type || $type === 'guest') {
            $rows = $rows->concat(
                EventRegistration::query()
                    ->where('event_id', $event->id)
                    ->get()
                    ->map(fn (EventRegistration $r) => [
                        'type' => 'guest',
                        'id' => $r->id,
                        'name' => $r->name,
                        'detail' => $r->email,
                        'email' => $r->email,
                    ])
            );
        }

        if (! $type || $type === 'volunteer') {
            $rows = $rows->concat(
                FormSubmission::query()
                    ->where('event_id', $event->id)
                    ->whereHas('form', fn ($q) => $q->where('key', FormDefinition::KEY_VOLUNTEER))
                    ->where('status', '!=', FormSubmission::STATUS_DECLINED)
                    ->get()
                    ->map(fn (FormSubmission $v) => [
                        'type' => 'volunteer',
                        'id' => $v->id,
                        'name' => $v->full_name,
                        'detail' => $v->email,
                        'email' => $v->email,
                    ])
            );
        }

        // One query for every check-in, keyed for lookup — the alternative is a
        // query per roster row, which on a 200-person event is 200 queries.
        $checkedIn = EventCheckIn::query()
            ->where('event_id', $event->id)
            ->get()
            ->keyBy(fn (EventCheckIn $c) => $c->checkable_type.':'.$c->checkable_id);

        $morphs = [
            'vendor' => (new VendorApplication)->getMorphClass(),
            'guest' => (new EventRegistration)->getMorphClass(),
            'volunteer' => (new FormSubmission)->getMorphClass(),
        ];

        return response()->json([
            'data' => $rows->map(function (array $row) use ($checkedIn, $morphs) {
                $key = $morphs[$row['type']].':'.$row['id'];
                $hit = $checkedIn->get($key);

                return [
                    ...$row,
                    'checked_in' => (bool) $hit,
                    'checked_in_at' => $hit?->checked_in_at?->toIso8601String(),
                ];
            })->values(),
        ]);
    }

    /**
     * Check people in.
     *
     * Takes a BATCH, always — even one scan is a batch of one — because that is
     * what makes offline queueing work. Each row reports its own outcome, so a
     * single bad id cannot discard the other forty scans the desk collected
     * while the wifi was down.
     */
    public function store(Request $request, Event $event): JsonResponse
    {
        $data = $request->validate([
            'entries' => ['required', 'array', 'min:1', 'max:500'],
            'entries.*.type' => ['required', Rule::in(['vendor', 'guest', 'volunteer'])],
            'entries.*.id' => ['required', 'integer'],
            'entries.*.method' => ['nullable', Rule::in(EventCheckIn::METHODS)],
            'entries.*.checked_in_at' => ['nullable', 'date'],
        ]);

        $results = [];

        foreach ($data['entries'] as $entry) {
            $model = $this->resolve($entry['type'], (int) $entry['id'], $event);

            if (! $model) {
                $results[] = [
                    'type' => $entry['type'],
                    'id' => $entry['id'],
                    'status' => 'not_found',
                ];

                continue;
            }

            // Claim-then-report: the unique index decides. A concurrent scan
            // from a second phone loses the insert and is reported as already
            // checked in, which is the truth.
            try {
                EventCheckIn::create([
                    'event_id' => $event->id,
                    'checkable_type' => $model->getMorphClass(),
                    'checkable_id' => $model->getKey(),
                    // Trusted from the client on purpose: an offline scan
                    // happened when it happened, not when the signal returned.
                    'checked_in_at' => $entry['checked_in_at'] ?? now(),
                    'checked_in_by' => $request->user()->id,
                    'method' => $entry['method'] ?? EventCheckIn::METHOD_QR,
                ]);

                $results[] = [
                    'type' => $entry['type'],
                    'id' => $entry['id'],
                    'status' => 'checked_in',
                ];
            } catch (UniqueConstraintViolationException) {
                $results[] = [
                    'type' => $entry['type'],
                    'id' => $entry['id'],
                    'status' => 'already',
                ];
            }
        }

        return response()->json(['data' => $results]);
    }

    /**
     * Undo a check-in — someone scanned the wrong badge.
     */
    public function destroy(Event $event, EventCheckIn $checkIn): JsonResponse
    {
        abort_unless($checkIn->event_id === $event->id, 404);

        $checkIn->delete();

        return response()->json(['message' => 'Check-in removed.']);
    }

    /**
     * Attendance counts, one query per party rather than one per row.
     */
    public function summary(Event $event): JsonResponse
    {
        $byType = EventCheckIn::query()
            ->where('event_id', $event->id)
            ->select('checkable_type', DB::raw('COUNT(*) as total'))
            ->groupBy('checkable_type')
            ->pluck('total', 'checkable_type');

        return response()->json([
            'data' => [
                'vendors' => (int) ($byType[(new VendorApplication)->getMorphClass()] ?? 0),
                'guests' => (int) ($byType[(new EventRegistration)->getMorphClass()] ?? 0),
                'volunteers' => (int) ($byType[(new FormSubmission)->getMorphClass()] ?? 0),
                'total' => (int) $byType->sum(),
            ],
        ]);
    }

    /**
     * The record behind a roster row, confirmed to belong to this event.
     *
     * Scoping to the event is what stops a guessed id from checking someone into
     * a market they were never coming to.
     */
    protected function resolve(string $type, int $id, Event $event): ?Model
    {
        return match ($type) {
            'vendor' => VendorApplication::where('id', $id)
                ->where('event_id', $event->id)
                ->first(),
            'guest' => EventRegistration::where('id', $id)
                ->where('event_id', $event->id)
                ->first(),
            'volunteer' => FormSubmission::where('id', $id)
                ->where('event_id', $event->id)
                ->first(),
            default => null,
        };
    }
}
