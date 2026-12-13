<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Uniform and bulk production quote requests (schools, companies, hotels,
 * churches, group aso-ebi). Priced by the team after the request, so this is
 * a request desk, not a shop order.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('originals_bulk_requests', function (Blueprint $table) {
            $table->id();
            $table->string('reference', 20)->unique();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();

            $table->string('organisation');
            $table->string('org_type', 30);
            $table->string('contact_name');
            $table->string('email');
            $table->string('phone', 40);
            $table->string('city', 120)->nullable();
            $table->string('contact_by', 20)->default('whatsapp');

            $table->json('items');
            $table->unsignedInteger('quantity');
            $table->string('sizing_method', 20);
            $table->json('size_breakdown')->nullable();
            $table->date('deadline')->nullable();
            $table->string('budget', 120)->nullable();
            $table->text('fabric_preference')->nullable();
            $table->string('colours', 255)->nullable();
            $table->boolean('needs_branding')->default(false);
            $table->text('notes')->nullable();

            $table->string('status', 30)->default('new')->index();
            $table->decimal('quoted_amount', 14, 2)->nullable();
            $table->string('currency', 3)->default('NGN');
            $table->text('admin_notes')->nullable();
            $table->timestamps();
        });

        Schema::create('originals_bulk_request_files', function (Blueprint $table) {
            $table->id();
            $table->foreignId('originals_bulk_request_id')->constrained()->cascadeOnDelete();
            // logo | reference | sheet
            $table->string('kind', 20);
            $table->string('path');
            $table->string('original_name', 200);
            $table->string('mime', 120)->nullable();
            $table->unsignedBigInteger('size')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('originals_bulk_request_files');
        Schema::dropIfExists('originals_bulk_requests');
    }
};
