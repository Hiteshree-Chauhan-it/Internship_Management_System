<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1. Extend projects table for shared project metadata
        Schema::table('projects', function (Blueprint $table) {
            $table->text('description')->nullable()->after('title');
            $table->boolean('is_shared')->default(false)->after('status');
        });

        // 2. Create student_projects table (many students -> one shared project)
        Schema::create('student_projects', function (Blueprint $table) {
            $table->id();
            $table->foreignId('student_id')->constrained('users')->restrictOnDelete();
            $table->foreignId('project_id')->constrained('projects')->cascadeOnDelete();
            $table->foreignId('internship_request_id')->nullable()->constrained('internship_requests')->nullOnDelete();
            $table->foreignId('guide_id')->constrained('users')->restrictOnDelete();
            $table->date('start_date')->nullable();
            $table->date('end_date')->nullable();
            $table->string('status', 30)->default('active')->index();
            $table->timestamp('allocated_at')->nullable();
            $table->timestamps();

            $table->unique(['student_id', 'project_id']);
            $table->index(['guide_id', 'status']);
        });

        // 3. Extend weekly_tasks for per-student auto-generated assignments
        Schema::table('weekly_tasks', function (Blueprint $table) {
            $table->foreignId('student_project_id')
                ->nullable()
                ->after('project_id')
                ->constrained('student_projects')
                ->cascadeOnDelete();
            $table->foreignId('student_id')
                ->nullable()
                ->after('student_project_id')
                ->constrained('users')
                ->cascadeOnDelete();
            $table->date('assigned_date')->nullable()->after('description');
            $table->boolean('is_auto_generated')->default(false)->after('due_date');

            $table->unique(['student_project_id', 'week_number'], 'weekly_tasks_student_project_week_unique');
            $table->index(['student_id', 'week_number']);
        });

        // 4. Link submissions to student_projects
        Schema::table('submissions', function (Blueprint $table) {
            $table->foreignId('student_project_id')
                ->nullable()
                ->after('project_id')
                ->constrained('student_projects')
                ->nullOnDelete();

            $table->index(['student_project_id', 'week_number']);
        });

        // 5. Extend evaluations with individual student_id, student_project_id, total_marks, assessment_type
        Schema::table('evaluations', function (Blueprint $table) {
            $table->foreignId('student_id')
                ->nullable()
                ->after('submission_id')
                ->constrained('users')
                ->restrictOnDelete();
            $table->foreignId('student_project_id')
                ->nullable()
                ->after('student_id')
                ->constrained('student_projects')
                ->nullOnDelete();
            $table->unsignedInteger('total_marks')->default(100)->after('marks');
            $table->string('assessment_type', 20)->default('online')->after('total_marks')->index();

            $table->index(['student_id', 'guide_id']);
        });

        // 6. Create dedicated assessment_attendances table
        Schema::create('assessment_attendances', function (Blueprint $table) {
            $table->id();
            $table->foreignId('student_id')->constrained('users')->restrictOnDelete();
            $table->foreignId('student_project_id')->constrained('student_projects')->cascadeOnDelete();
            $table->foreignId('project_id')->constrained('projects')->cascadeOnDelete();
            $table->foreignId('weekly_task_id')->nullable()->constrained('weekly_tasks')->nullOnDelete();
            $table->unsignedInteger('week_number');
            $table->foreignId('guide_id')->constrained('users')->restrictOnDelete();
            $table->string('attendance_type', 20)->index(); // online, offline, absent
            $table->date('assessment_date');
            $table->text('remarks')->nullable();
            $table->timestamps();

            $table->unique(['student_project_id', 'week_number'], 'attendance_student_project_week_unique');
            $table->index(['guide_id', 'week_number']);
            $table->index(['student_id', 'week_number']);
        });

        // 7. Backfill student_projects, submissions.student_project_id, and evaluations for existing records
        $projects = DB::table('projects')->get();
        foreach ($projects as $proj) {
            $req = DB::table('internship_requests')->where('id', $proj->internship_request_id)->first();
            $spId = DB::table('student_projects')->insertGetId([
                'student_id' => $proj->student_id,
                'project_id' => $proj->id,
                'internship_request_id' => $proj->internship_request_id,
                'guide_id' => $proj->guide_id,
                'start_date' => $req?->start_date,
                'end_date' => $req?->end_date,
                'status' => $proj->status ?? 'active',
                'allocated_at' => $proj->allocated_at ?? $proj->created_at,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            DB::table('submissions')
                ->where('project_id', $proj->id)
                ->where('student_id', $proj->student_id)
                ->update(['student_project_id' => $spId]);
        }

        $evaluations = DB::table('evaluations')->get();
        foreach ($evaluations as $eval) {
            $sub = DB::table('submissions')->where('id', $eval->submission_id)->first();
            if ($sub) {
                DB::table('evaluations')
                    ->where('id', $eval->id)
                    ->update([
                        'student_id' => $sub->student_id,
                        'student_project_id' => $sub->student_project_id,
                    ]);
            }
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('assessment_attendances');

        Schema::table('evaluations', function (Blueprint $table) {
            $table->dropIndex(['student_id', 'guide_id']);
            $table->dropConstrainedForeignId('student_project_id');
            $table->dropConstrainedForeignId('student_id');
            $table->dropColumn(['total_marks', 'assessment_type']);
        });

        Schema::table('submissions', function (Blueprint $table) {
            $table->dropIndex(['student_project_id', 'week_number']);
            $table->dropConstrainedForeignId('student_project_id');
        });

        Schema::table('weekly_tasks', function (Blueprint $table) {
            $table->dropUnique('weekly_tasks_student_project_week_unique');
            $table->dropIndex(['student_id', 'week_number']);
            $table->dropConstrainedForeignId('student_id');
            $table->dropConstrainedForeignId('student_project_id');
            $table->dropColumn(['assigned_date', 'is_auto_generated']);
        });

        Schema::dropIfExists('student_projects');

        Schema::table('projects', function (Blueprint $table) {
            $table->dropColumn(['description', 'is_shared']);
        });
    }
};
