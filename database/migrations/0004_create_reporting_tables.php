<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('weekly_tasks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->nullable()->constrained('projects')->cascadeOnDelete();
            $table->unsignedInteger('week_number');
            $table->string('title', 255);
            $table->text('description');
            $table->date('due_date');
            $table->softDeletes();
            $table->timestamps();

            $table->index(['project_id', 'week_number']);
        });

        Schema::create('submissions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained('projects')->restrictOnDelete();
            $table->foreignId('student_id')->constrained('users')->restrictOnDelete();
            $table->foreignId('weekly_task_id')->nullable()->constrained('weekly_tasks')->nullOnDelete();
            $table->unsignedInteger('week_number');
            $table->string('task_title', 255);
            $table->text('summary');
            $table->unsignedInteger('hours_worked');
            $table->text('challenges')->nullable();
            $table->string('attachment_name', 255);
            $table->string('attachment_path', 500)->nullable();
            $table->string('file_type', 150)->nullable();
            $table->unsignedBigInteger('file_size')->nullable();
            $table->timestamp('submitted_at')->nullable();
            $table->string('status', 20)->default('submitted')->index(); // submitted, evaluated
            $table->timestamps();

            $table->index(['project_id', 'week_number']);
            $table->index('student_id');
        });

        Schema::create('evaluations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('submission_id')->unique()->constrained('submissions')->cascadeOnDelete();
            $table->foreignId('guide_id')->constrained('users')->restrictOnDelete();
            $table->unsignedTinyInteger('marks');
            $table->text('feedback');
            $table->timestamp('evaluated_at');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('evaluations');
        Schema::dropIfExists('submissions');
        Schema::dropIfExists('weekly_tasks');
    }
};
