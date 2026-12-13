<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Which page a bulk request came from: `uniforms` (schools, companies, hotels…)
 * or `production` (brands and retailers having their designs made, group orders).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('originals_bulk_requests', function (Blueprint $table) {
            $table->string('kind', 20)->default('uniforms')->after('reference')->index();
        });
    }

    public function down(): void
    {
        Schema::table('originals_bulk_requests', function (Blueprint $table) {
            $table->dropIndex(['kind']);
            $table->dropColumn('kind');
        });
    }
};
