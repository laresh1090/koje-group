<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ImageUploadTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_upload_an_image(): void
    {
        Storage::fake('public');
        $token = User::factory()->create(['role' => User::ROLE_ADMIN])
            ->createToken('t')->plainTextToken;

        $res = $this->withToken($token)->postJson('/api/admin/uploads/image', [
            'image' => UploadedFile::fake()->image('banner.jpg', 800, 400),
        ]);

        $res->assertCreated()
            ->assertJsonStructure(['path', 'url', 'absolute_url']);

        $path = $res->json('path');
        Storage::disk('public')->assertExists($path);
        $this->assertStringStartsWith('events/', $path);
    }

    public function test_non_admin_cannot_upload(): void
    {
        $token = User::factory()->create(['role' => User::ROLE_USER])
            ->createToken('t')->plainTextToken;

        $this->withToken($token)->postJson('/api/admin/uploads/image', [
            'image' => UploadedFile::fake()->image('banner.jpg'),
        ])->assertForbidden();
    }

    public function test_non_image_is_rejected(): void
    {
        $token = User::factory()->create(['role' => User::ROLE_ADMIN])
            ->createToken('t')->plainTextToken;

        $this->withToken($token)->postJson('/api/admin/uploads/image', [
            'image' => UploadedFile::fake()->create('doc.pdf', 100, 'application/pdf'),
        ])->assertStatus(422);
    }

    public function test_admin_can_create_event_with_custom_slug(): void
    {
        $token = User::factory()->create(['role' => User::ROLE_ADMIN])
            ->createToken('t')->plainTextToken;

        $this->withToken($token)->postJson('/api/admin/events', [
            'title' => 'My Event',
            'slug' => 'a-totally-custom-url',
            'starts_at' => now()->addDay()->toDateTimeString(),
            'is_published' => true,
            'expectations' => ['Learn something new'],
        ])->assertCreated()->assertJsonPath('data.slug', 'a-totally-custom-url');

        $this->assertDatabaseHas('events', ['slug' => 'a-totally-custom-url']);
    }
}
