<?php

namespace App\Services;

use App\Models\StudentProject;
use App\Models\WeeklyTask;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

class WeeklyAssignmentGenerator
{
    private const DEFAULT_TEMPLATES = [
        1 => ['Onboarding & System Architecture Study', 'Document company tech stack, team workflow, and project objectives.'],
        2 => ['Requirement Analysis & Module Design', 'Prepare requirement specification, ER diagram, or component plan for your assigned module.'],
        3 => ['Core Implementation — Sprint 1', 'Submit progress on initial feature implementation and environment integration.'],
        4 => ['Core Implementation — Sprint 2', 'Submit progress on module development, APIs/UI, and code reviews.'],
        5 => ['Testing, QA & Final Review', 'Document unit/integration testing, bug fixes, and final internship learnings.'],
    ];

    /**
     * Automatically generate exactly 5 weekly assignments for an individual StudentProject.
     * Consecutive 7-day periods from start_date (e.g., Jan 1 -> Jan 7, Jan 8 -> Jan 14, ...).
     * Idempotent: repeated calls will never create duplicate tasks or delete submissions.
     */
    public function generateForStudentProject(StudentProject $studentProject, int $weeksCount = 5): int
    {
        $studentProject->loadMissing(['internshipRequest', 'project']);

        $startDate = $studentProject->start_date
            ? Carbon::parse($studentProject->start_date)
            : ($studentProject->internshipRequest?->start_date
                ? Carbon::parse($studentProject->internshipRequest->start_date)
                : Carbon::now());

        $weeksCount = max(1, $weeksCount);
        $createdCount = 0;

        DB::transaction(function () use ($studentProject, $startDate, $weeksCount, &$createdCount) {
            for ($week = 1; $week <= $weeksCount; $week++) {
                $assignedDate = $startDate->copy()->addDays(($week - 1) * 7)->format('Y-m-d');
                $dueDate = $startDate->copy()->addDays($week * 7 - 1)->format('Y-m-d');

                $existing = WeeklyTask::where('student_project_id', $studentProject->id)
                    ->where('week_number', $week)
                    ->first();

                if ($existing) {
                    // Safely sync dates if start date changed without touching submissions
                    if ($existing->assigned_date?->format('Y-m-d') !== $assignedDate || $existing->due_date?->format('Y-m-d') !== $dueDate) {
                        $existing->update([
                            'assigned_date' => $assignedDate,
                            'due_date' => $dueDate,
                        ]);
                    }
                    continue;
                }

                $template = self::DEFAULT_TEMPLATES[$week] ?? [
                    "Week {$week}",
                    "Document tasks completed, technical learnings, and milestones achieved during Week {$week}.",
                ];

                WeeklyTask::create([
                    'project_id' => $studentProject->project_id,
                    'student_project_id' => $studentProject->id,
                    'student_id' => $studentProject->student_id,
                    'week_number' => $week,
                    'title' => "Week {$week}",
                    'description' => $template[1],
                    'assigned_date' => $assignedDate,
                    'due_date' => $dueDate,
                    'is_auto_generated' => true,
                ]);

                $createdCount++;
            }
        });

        return $createdCount;
    }
}
