<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('companies', function (Blueprint $table) {
            $table->id();
            $table->string('name', 180);
            $table->string('location', 180);
            $table->string('industry', 120);
            $table->string('hr_contact', 180);
            $table->string('website', 255)->nullable();
            $table->string('linkedin', 255)->nullable();
            $table->timestamps();
        });

        Schema::create('internship_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('student_id')->constrained('users')->restrictOnDelete();
            $table->foreignId('company_id')->nullable()->constrained('companies')->nullOnDelete();
            $table->string('company_name', 180);
            $table->string('company_website', 255)->nullable();
            $table->string('company_linkedin', 255)->nullable();
            $table->string('location', 180);
            $table->string('role_title', 180);
            $table->string('duration', 60);
            $table->date('start_date');
            $table->date('end_date');
            $table->string('stipend', 100)->nullable();
            $table->string('offer_letter_ref', 255);
            $table->string('offer_letter_path', 500)->nullable();
            $table->text('description');
            $table->string('status', 20)->default('pending')->index(); // pending, approved, rejected
            $table->text('admin_remarks')->nullable();
            $table->timestamp('submitted_at')->nullable();
            $table->timestamps();

            $table->index(['student_id', 'status']);
        });

        Schema::create('request_reviews', function (Blueprint $table) {
            $table->id();
            $table->foreignId('internship_request_id')->constrained('internship_requests')->cascadeOnDelete();
            $table->foreignId('admin_id')->constrained('users')->restrictOnDelete();
            $table->string('status', 20);
            $table->text('remarks')->nullable();
            $table->timestamp('reviewed_at');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('request_reviews');
        Schema::dropIfExists('internship_requests');
        Schema::dropIfExists('companies');
    }
};
