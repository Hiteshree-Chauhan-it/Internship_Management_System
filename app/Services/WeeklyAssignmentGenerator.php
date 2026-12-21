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
        5 => ['Testing, QA & Mid-Term Review', 'Document unit/integration testing, bug fixes, and mid-term internship learnings.'],
        6 => ['Feature Refinement & Optimization', 'Summarize performance improvements, edge-case handling, and mentor feedback applied.'],
        7 => ['Deployment & Documentation', 'Document deployment workflow, user guides, or technical handover notes.'],
        8 => ['Final Project Consolidation', 'Prepare final internship summary, key deliverables, and outcomes achieved.'],
    ];

    /**
     * Automatically generate weekly assignments for an individual StudentProject.
     * Prevents duplicate week assignments using DB unique constraints & firstOrCreate.
     */
    public function generateForStudentProject(StudentProject $studentProject, ?int $weeksCount = null): int
    {
        $studentProject->loadMissing(['internshipRequest', 'project']);

        $startDate = $studentProject->start_date
            ? Carbon::parse($studentProject->start_date)
            : ($studentProject->internshipRequest?->start_date
                ? Carbon::parse($studentProject->internshipRequest->start_date)
                : Carbon::now());

        $endDate = $studentProject->end_date
            ? Carbon::parse($studentProject->end_date)
            : ($studentProject->internshipRequest?->end_date
                ? Carbon::parse($studentProject->internshipRequest->end_date)
                : null);

        if ($weeksCount === null) {
            $calculated = $endDate ? (int) ceil($startDate->diffInDays($endDate) / 7) : 8;
            $minWeeks = (int) config('internship.min_weekly_reports', 5);
            $weeksCount = max($minWeeks, min(16, $calculated));
        }

        $createdCount = 0;

        DB::transaction(function () use ($studentProject, $startDate, $weeksCount, &$createdCount) {
            for ($week = 1; $week <= $weeksCount; $week++) {
                $existing = WeeklyTask::where('student_project_id', $studentProject->id)
                    ->where('week_number', $week)
                    ->first();

                if ($existing) {
                    continue;
                }

                $template = self::DEFAULT_TEMPLATES[$week] ?? [
                    "Week {$week} Progress & Deliverables",
                    "Document tasks completed, technical learnings, and milestones achieved during Week {$week}.",
                ];

                $assignedDate = $startDate->copy()->addWeeks($week - 1);
                $dueDate = $startDate->copy()->addWeeks($week);

                WeeklyTask::create([
                    'project_id' => $studentProject->project_id,
                    'student_project_id' => $studentProject->id,
                    'student_id' => $studentProject->student_id,
                    'week_number' => $week,
                    'title' => $template[0],
                    'description' => $template[1],
                    'assigned_date' => $assignedDate->format('Y-m-d'),
                    'due_date' => $dueDate->format('Y-m-d'),
                    'is_auto_generated' => true,
                ]);

                $createdCount++;
            }
        });

        return $createdCount;
    }
}
