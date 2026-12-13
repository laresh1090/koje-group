<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Koje Originals — the bespoke clothing catalogue.
 *
 * Collections group outfits; each outfit has its own photos and its own fabric
 * list, because price depends on the fabric the outfit is made in (the same
 * fabric costs differently on a shirt and on a three-piece agbada). There is no
 * shared fabric table for that reason.
 *
 * Image paths are stored as the frontend uses them: "/storage/..." for admin
 * uploads, "/images/..." for photos shipped with the Next app. imageUrl() on
 * the frontend already tells the two apart.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('originals_collections', function (Blueprint $table) {
            $table->id();
            $table->string('slug')->unique();
            $table->string('name');
            $table->string('tagline', 500)->nullable();
            $table->string('cover_image')->nullable();
            $table->unsignedSmallInteger('position')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('originals_outfits', function (Blueprint $table) {
            $table->id();
            // Restrict, not cascade: deleting a collection must not silently
            // delete every outfit (and orphan the orders pointing at them).
            $table->foreignId('originals_collection_id')->constrained()->restrictOnDelete();
            $table->string('slug')->unique();
            $table->string('name');
            // men | women | unisex — decides which measurements the order form asks for.
            $table->string('gender', 10)->default('unisex');
            $table->string('summary', 500)->nullable();
            $table->text('description')->nullable();
            $table->string('lead_time', 60)->nullable();
            $table->json('details')->nullable();
            $table->boolean('is_featured')->default(false);
            // Unpublished outfits are invisible to the public API and cannot be ordered.
            $table->boolean('is_published')->default(true);
            $table->unsignedSmallInteger('position')->default(0);
            $table->timestamps();

            $table->index(['is_published', 'position']);
        });

        Schema::create('originals_outfit_images', function (Blueprint $table) {
            $table->id();
            $table->foreignId('originals_outfit_id')->constrained()->cascadeOnDelete();
            $table->string('path');
            $table->unsignedSmallInteger('position')->default(0);
            $table->timestamps();
        });

        Schema::create('originals_fabrics', function (Blueprint $table) {
            $table->id();
            $table->foreignId('originals_outfit_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->string('note')->nullable();
            // The CURRENT price of the finished outfit in this fabric. Snapshotted
            // onto the order, so editing it never re-prices an order already placed.
            $table->decimal('price', 12, 2);
            $table->char('currency', 3)->default('NGN');
            $table->unsignedSmallInteger('position')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('originals_fabrics');
        Schema::dropIfExists('originals_outfit_images');
        Schema::dropIfExists('originals_outfits');
        Schema::dropIfExists('originals_collections');
    }
};
