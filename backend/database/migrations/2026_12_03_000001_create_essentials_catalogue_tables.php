<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Koje Essentials — the ready-to-wear catalogue (docs/plans/essentials/00-MASTER-PLAN.md §2).
 *
 * Stock lives on a variant = product × colour × size, because a "Navy M" and a
 * "Wine M" are different shelves. A product sold in one colour has variants
 * with a null colour.
 *
 * Image paths are stored as the frontend uses them: "/storage/..." for admin
 * uploads, "/images/..." for photos shipped with the Next app.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('essentials_categories', function (Blueprint $table) {
            $table->id();
            $table->string('gender', 10);                 // men | women
            $table->string('name', 120);
            $table->string('slug')->unique();
            $table->unsignedSmallInteger('position')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->unique(['gender', 'name']);
        });

        Schema::create('essentials_products', function (Blueprint $table) {
            $table->id();
            // Restrict: deleting a category must not silently delete its products.
            $table->foreignId('essentials_category_id')->constrained()->restrictOnDelete();
            $table->string('slug')->unique();
            $table->string('name');
            $table->string('gender', 10);
            $table->string('summary', 500)->nullable();
            $table->json('details')->nullable();
            // Prices include VAT. compare_at_price is the old price when on sale.
            $table->decimal('price', 12, 2);
            $table->decimal('compare_at_price', 12, 2)->nullable();
            $table->boolean('is_new')->default(false);
            $table->boolean('is_best_seller')->default(false);
            // Unpublished products are invisible to the public API and cannot be bought.
            $table->boolean('is_published')->default(true);
            $table->unsignedSmallInteger('position')->default(0);
            $table->timestamps();

            $table->index(['is_published', 'position']);
        });

        Schema::create('essentials_product_images', function (Blueprint $table) {
            $table->id();
            $table->foreignId('essentials_product_id')->constrained()->cascadeOnDelete();
            $table->string('path');
            $table->string('alt')->nullable();
            $table->unsignedSmallInteger('position')->default(0);
            $table->timestamps();
        });

        Schema::create('essentials_colors', function (Blueprint $table) {
            $table->id();
            $table->foreignId('essentials_product_id')->constrained()->cascadeOnDelete();
            $table->string('name', 60);
            $table->string('hex', 7)->default('#000000');
            $table->unsignedSmallInteger('position')->default(0);
            $table->timestamps();
        });

        Schema::create('essentials_variants', function (Blueprint $table) {
            $table->id();
            $table->foreignId('essentials_product_id')->constrained()->cascadeOnDelete();
            $table->foreignId('essentials_color_id')->nullable()->constrained()->cascadeOnDelete();
            $table->string('size', 10);
            $table->string('sku', 64)->nullable()->unique();
            $table->unsignedInteger('stock')->default(0);
            $table->timestamps();

            $table->unique(['essentials_product_id', 'essentials_color_id', 'size'], 'essentials_variants_unique');
        });

        Schema::create('essentials_delivery_zones', function (Blueprint $table) {
            $table->id();
            $table->string('name', 120);
            $table->string('areas', 500)->nullable();
            $table->decimal('fee', 12, 2)->default(0);
            $table->string('eta', 120)->nullable();
            $table->unsignedSmallInteger('position')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('essentials_pickup_points', function (Blueprint $table) {
            $table->id();
            $table->string('name', 120);
            $table->string('address', 500);
            $table->string('hours', 120)->nullable();
            $table->decimal('fee', 12, 2)->default(0);
            $table->unsignedSmallInteger('position')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('essentials_pickup_points');
        Schema::dropIfExists('essentials_delivery_zones');
        Schema::dropIfExists('essentials_variants');
        Schema::dropIfExists('essentials_colors');
        Schema::dropIfExists('essentials_product_images');
        Schema::dropIfExists('essentials_products');
        Schema::dropIfExists('essentials_categories');
    }
};
