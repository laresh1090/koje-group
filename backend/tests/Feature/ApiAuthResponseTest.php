<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * Unauthenticated API requests must return 401, never a redirect or a 500.
 *
 * Laravel defaults `redirectGuestsTo` to `fn () => route('login')`. This backend
 * is JSON-only and has no `login` route, so a protected request that did not send
 * `Accept: application/json` blew up with "Route [login] not defined" — a 500 the
 * frontend could not interpret, leaving the admin bouncing between pages.
 */
class ApiAuthResponseTest extends TestCase
{
    use RefreshDatabase;

    public static function protectedRoutes(): array
    {
        return [
            'me' => ['/api/me'],
            'admin campaigns' => ['/api/admin/campaigns'],
            'admin registrations' => ['/api/admin/registrations'],
        ];
    }

    #[DataProvider('protectedRoutes')]
    public function test_unauthenticated_request_returns_401_with_json_accept(string $route): void
    {
        $this->getJson($route)->assertStatus(401);
    }

    /** The regression: no Accept header at all. This is what produced the 500. */
    #[DataProvider('protectedRoutes')]
    public function test_unauthenticated_request_returns_401_without_accept_header(string $route): void
    {
        $response = $this->get($route, ['Accept' => '']);

        $response->assertStatus(401);
        $this->assertNotSame(
            302,
            $response->getStatusCode(),
            'API routes must never redirect guests to a web login page.'
        );
    }

    #[DataProvider('protectedRoutes')]
    public function test_invalid_token_returns_401(string $route): void
    {
        $this->withToken('not-a-real-token')->get($route, ['Accept' => ''])
            ->assertStatus(401);
    }

    public function test_authenticated_admin_still_reaches_protected_routes(): void
    {
        $token = User::factory()->create(['role' => User::ROLE_ADMIN])
            ->createToken('t')->plainTextToken;

        $this->withToken($token)->getJson('/api/me')->assertOk();
        $this->withToken($token)->getJson('/api/admin/campaigns')->assertOk();
    }

    public function test_non_admin_is_forbidden_not_redirected(): void
    {
        $token = User::factory()->create(['role' => User::ROLE_USER])
            ->createToken('t')->plainTextToken;

        $this->withToken($token)->get('/api/admin/campaigns', ['Accept' => ''])
            ->assertStatus(403);
    }

    public function test_public_routes_remain_open(): void
    {
        $this->getJson('/api/events')->assertOk();
    }
}
