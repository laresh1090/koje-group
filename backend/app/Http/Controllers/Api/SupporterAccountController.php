<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\SupporterAccountLinker;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\URL;
use Illuminate\Validation\ValidationException;

/**
 * Lets a supporter turn an invite into a real account.
 *
 * The invite email carries a signed URL keyed on the email address, so no token
 * column is needed — the same approach the newsletter unsubscribe links use.
 * Signing is what stops anyone claiming an account for an address they do not
 * control; without it this endpoint would be an open account-creation hole.
 */
class SupporterAccountController extends Controller
{
    /**
     * Build the signed link that the invite email sends.
     */
    public static function claimUrl(string $email): string
    {
        $signed = URL::temporarySignedRoute(
            'supporters.claim',
            now()->addDays(30),
            ['email' => mb_strtolower(trim($email))],
        );

        // The query string is forwarded to the API verbatim. Do NOT append
        // `email` again — it is already in the signed parameters, and a
        // duplicated key changes the string Laravel hashes, which invalidates
        // the signature and makes every invite link fail validation.
        return rtrim(config('app.frontend_url'), '/')
            .'/claim-account?'.parse_url($signed, PHP_URL_QUERY);
    }

    public function claim(Request $request, SupporterAccountLinker $linker): JsonResponse
    {
        if (! $request->hasValidSignature()) {
            throw ValidationException::withMessages([
                'signature' => ['This invitation link is invalid or has expired.'],
            ]);
        }

        $email = mb_strtolower(trim((string) $request->query('email')));

        if (User::where('email', $email)->exists()) {
            throw ValidationException::withMessages([
                'email' => ['An account already exists for this address. Please log in instead.'],
            ]);
        }

        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $user = User::create([
            'name' => $data['name'],
            'email' => $email,
            'password' => $data['password'],
            'role' => User::ROLE_USER,
        ]);

        // Back-fill everything this address already did.
        $linked = $linker->link($user);

        return response()->json([
            'user' => $user,
            'token' => $user->createToken('api')->plainTextToken,
            'linked' => $linked,
        ], 201);
    }
}
