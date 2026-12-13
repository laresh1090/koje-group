<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Api\Admin\Concerns\PaginatesAdminLists;
use App\Http\Controllers\Controller;
use App\Http\Resources\EventRegistrationResource;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\FormSubmissionAnswer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class AdminRegistrationController extends Controller
{
    use PaginatesAdminLists;

    /**
     * All registrations across events (optionally filtered by event).
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $registrations = EventRegistration::query()
            ->with(['event' => fn ($q) => $q->withListingData(), 'submission.answers.field.options'])
            ->when($request->filled('event_id'), fn ($q) => $q->where('event_id', $request->integer('event_id')))
            ->latest()
            ->paginate(self::PER_PAGE);

        FormSubmissionAnswer::preloadUploads(
            $registrations->getCollection()->pluck('submission')->filter()->pluck('answers')->flatten()
        );

        return EventRegistrationResource::collection($registrations);
    }

    /**
     * Registrants for a single event.
     */
    public function forEvent(Event $event): AnonymousResourceCollection
    {
        $registrations = $event->registrations()->with('submission.answers.field.options')->latest()->paginate(self::PER_PAGE);

        return EventRegistrationResource::collection($registrations);
    }

    public function destroy(EventRegistration $registration): JsonResponse
    {
        $registration->delete();

        return response()->json(['message' => 'Registration removed.']);
    }
}
