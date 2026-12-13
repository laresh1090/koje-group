<?php

namespace Tests\Feature;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class PublicStorageRouteTest extends TestCase
{
    public function test_uploaded_images_are_served_from_the_public_disk(): void
    {
        Storage::fake('public');
        $path = UploadedFile::fake()->image('banner.png')->store('events', 'public');

        $this->get('/storage/'.$path)->assertOk();
        $this->get('/storage/events/missing.png')->assertNotFound();
        $this->get('/storage/../.env')->assertNotFound();
    }
}
