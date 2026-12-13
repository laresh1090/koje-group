<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\EssentialsCustomerOrderResource;
use App\Mail\EssentialsLinkOrders;
use App\Models\EssentialsOrder;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;

/**
 * Customers finding their Koje Essentials orders.
 *
 * - Track: order number AND email must both match. Short form only.
 * - My Orders: orders linked to the signed-in account (user_id) only.
 *   Never "every order with my email": sign-up does not prove the email is
 *   yours, so guest orders are linked only through a link sent to that inbox.
 */
class EssentialsOrdersController extends Controller
{
    public const LINK_HOURS = 24;

    public function track(Request $request): JsonResponse
    {
        $data = $request->validate([
            'reference' => ['required', 'string', 'max:20'],
            'email' => ['required', 'email', 'max:255'],
        ]);

        $order = EssentialsOrder::with('items')
            ->where('reference', mb_strtoupper(trim($data['reference'])))
            ->where('email', mb_strtolower(trim($data['email'])))
            ->where('status', '!=', EssentialsOrder::STATUS_PENDING)
            ->first();

        if (! $order) {
            return response()->json(['message' => "We couldn't find that order. Check the order number and email."], 404);
        }

        return response()->json(['data' => new EssentialsCustomerOrderResource($order)]);
    }

    public function mine(Request $request): JsonResponse
    {
        $user = $request->user();

        $orders = EssentialsOrder::with('items')
            ->where('user_id', $user->id)
            ->where('status', '!=', EssentialsOrder::STATUS_PENDING)
            ->latest()
            ->get();

        return response()->json([
            'data' => $orders->map(fn ($o) => (new EssentialsCustomerOrderResource($o))->full()->resolve($request))->all(),
            // Guest orders under this email that could be added by link.
            'unlinked' => $this->unlinked($user)->count(),
        ]);
    }

    /** Email a one-time link that adds this email's guest orders to the account. */
    public function requestLink(Request $request): JsonResponse
    {
        $user = $request->user();
        $count = $this->unlinked($user)->count();

        if ($count === 0) {
            return response()->json(['message' => 'There are no past orders to add.'], 422);
        }

        $nonce = Str::random(40);
        Cache::put("essentials-link:{$nonce}", $user->id, now()->addHours(self::LINK_HOURS));

        $url = URL::temporarySignedRoute('essentials.link-orders', now()->addHours(self::LINK_HOURS), [
            'user' => $user->id,
            'email' => mb_strtolower($user->email),
            'nonce' => $nonce,
        ]);

        Mail::to($user->email)->queue(new EssentialsLinkOrders($user, $url, $count));

        return response()->json(['message' => "We've sent a link to {$user->email}. Open it to add your orders."]);
    }

    /**
     * Opened from the email. The signature proves the link came from us; the
     * nonce makes it work once. Then back to My Account with the result.
     */
    public function link(Request $request): RedirectResponse
    {
        $account = EssentialsOrder::storeUrl('/account');

        if (! $request->hasValidSignature()) {
            return redirect()->away("{$account}?link=expired");
        }

        $user = User::find($request->integer('user'));
        $owner = Cache::pull('essentials-link:'.$request->string('nonce'));

        // The email in the link must still be the account's email.
        if (! $user || (int) $owner !== $user->id || mb_strtolower($user->email) !== $request->string('email')->toString()) {
            return redirect()->away("{$account}?link=expired");
        }

        $linked = $this->unlinked($user)->update(['user_id' => $user->id]);

        return redirect()->away("{$account}?linked={$linked}");
    }

    protected function unlinked(User $user)
    {
        return EssentialsOrder::whereNull('user_id')
            ->where('email', mb_strtolower($user->email))
            ->where('status', '!=', EssentialsOrder::STATUS_PENDING);
    }
}
