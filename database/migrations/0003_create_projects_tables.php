<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('projects', function (Blueprint $table) {
            $table->id();
            $table->string('project_code', 40)->unique();
            $table->foreignId('internship_request_id')->unique()->constrained('internship_requests')->restrictOnDelete();
            $table->string('title', 255);
            $table->foreignId('student_id')->constrained('users')->restrictOnDelete();
            $table->foreignId('company_id')->nullable()->constrained('companies')->nullOnDelete();
            $table->foreignId('guide_id')->constrained('users')->restrictOnDelete();
            $table->string('status', 30)->default('active')->index();
            $table->timestamp('allocated_at')->nullable();
            $table->timestamps();

            $table->index('student_id');
            $table->index('guide_id');
        });

        Schema::create('project_guides', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained('projects')->cascadeOnDelete();
            $table->foreignId('guide_id')->constrained('users')->restrictOnDelete();
            $table->foreignId('assigned_by')->constrained('users')->restrictOnDelete();
            $table->timestamp('assigned_at');
            $table->timestamp('unassigned_at')->nullable();
            $table->timestamps();

            $table->index(['project_id', 'unassigned_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('project_guides');
        Schema::dropIfExists('projects');
    }
};
