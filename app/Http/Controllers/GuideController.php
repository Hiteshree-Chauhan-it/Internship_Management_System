<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Evaluation;
use App\Models\Notification;
use App\Models\Project;
use App\Models\Submission;
use App\Models\WeeklyTask;
use Illuminate\Foundation\Auth\Access\AuthorizesRequests;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class GuideController extends Controller
{
    use AuthorizesRequests;

    public function dashboard(Request $request): JsonResponse
    {
        return $this->projects($request);
    }

    public function projects(Request $request): JsonResponse
    {
        $guide = $request->user();

        $projects = Project::with(['student.studentProfile', 'guide', 'company', 'internshipRequest'])
            ->where('guide_id', $guide->id)
            ->orderByDesc('id')
            ->get();

        $projectIds = $projects->pluck('id');

        $submissions = Submission::with(['project', 'student', 'evaluation'])
            ->whereIn('project_id', $projectIds)
            ->orderByDesc('submitted_at')
            ->orderByDesc('id')
            ->get()
            ->map->toFrontendArray()
            ->values();

        return response()->json([
            'projects' => $projects->map->toFrontendArray()->values(),
            'submissions' => $submissions,
        ]);
    }

    public function projectDetail(string $id): JsonResponse
    {
        $project = $this->resolveProject($id);
        if (! $project) {
            return response()->json(['message' => 'Project not found.'], 404);
        }

        $this->authorize('view', $project);

        $project->load(['student.studentProfile', 'guide', 'company', 'internshipRequest.project']);

        $submissions = Submission::with(['project', 'student', 'evaluation'])
            ->where('project_id', $project->id)
            ->orderByDesc('submitted_at')
            ->orderByDesc('id')
            ->get()
            ->map->toFrontendArray()
            ->values();

        $tasks = WeeklyTask::with('project')
            ->where(function ($query) use ($project) {
                $query->whereNull('project_id')
                    ->orWhere('project_id', $project->id);
            })
            ->orderBy('week_number')
            ->orderBy('id')
            ->get()
            ->map->toFrontendArray()
            ->values();

        return response()->json([
            'project' => $project->toFrontendArray(),
            'student' => $project->student?->toFrontendArray(),
            'request' => $project->internshipRequest?->toFrontendArray(),
            'submissions' => $submissions,
            'tasks' => $tasks,
        ]);
    }

    public function submissions(Request $request): JsonResponse
    {
        $guide = $request->user();

        $submissions = Submission::with(['project', 'student', 'evaluation'])
            ->whereHas('project', function ($query) use ($guide) {
                $query->where('guide_id', $guide->id);
            })
            ->orderByDesc('submitted_at')
            ->orderByDesc('id')
            ->get()
            ->map->toFrontendArray()
            ->values();

        return response()->json([
            'submissions' => $submissions,
        ]);
    }

    public function evaluate(Request $request, Submission $submission): JsonResponse
    {
        $this->authorize('evaluate', $submission);

        $input = [
            'marks' => $request->input('marks'),
            'feedback' => $request->input('feedback', $request->input('guideFeedback')),
        ];

        $validated = validator($input, [
            'marks' => ['required', 'integer', 'min:0', 'max:100'],
            'feedback' => ['required', 'string', 'max:3000'],
        ])->validate();

        $guide = $request->user();

        $updated = DB::transaction(function () use ($submission, $guide, $validated) {
            $lockedSubmission = Submission::whereKey($submission->id)->lockForUpdate()->first();

            Evaluation::updateOrCreate(
                ['submission_id' => $lockedSubmission->id],
                [
                    'guide_id' => $guide->id,
                    'marks' => (int) $validated['marks'],
                    'feedback' => trim($validated['feedback']),
                    'evaluated_at' => now(),
                ]
            );

            $lockedSubmission->update([
                'status' => Submission::STATUS_EVALUATED,
            ]);

            Notification::create([
                'user_id' => $lockedSubmission->student_id,
                'title' => "Week {$lockedSubmission->week_number} Report Evaluated",
                'message' => "You received {$validated['marks']}/100 marks for Week {$lockedSubmission->week_number}.",
            ]);

            ActivityLog::record(
                $guide->id,
                'submission_evaluated',
                "Evaluated submission #{$lockedSubmission->id} (Week {$lockedSubmission->week_number}) with {$validated['marks']}/100."
            );

            return $lockedSubmission->fresh(['project', 'student', 'evaluation']);
        });

        return response()->json([
            'submission' => $updated->toFrontendArray(),
        ]);
    }

    public function requestRevision(Request $request, Submission $submission): JsonResponse
    {
        $this->authorize('evaluate', $submission);

        $input = [
            'reason' => $request->input('reason', $request->input('revisionReason')),
        ];

        $validated = validator($input, [
            'reason' => ['required', 'string', 'max:3000'],
        ])->validate();

        $guide = $request->user();

        $updated = DB::transaction(function () use ($submission, $guide, $validated) {
            $lockedSubmission = Submission::whereKey($submission->id)->lockForUpdate()->first();

            $lockedSubmission->update([
                'status' => Submission::STATUS_REVISION_REQUIRED,
                'revision_reason' => trim($validated['reason']),
                'revision_requested_at' => now(),
                'revision_requested_by' => $guide->id,
            ]);

            Notification::create([
                'user_id' => $lockedSubmission->student_id,
                'title' => "Revision Required — Week {$lockedSubmission->week_number}",
                'message' => "{$guide->name} requested a revision for Week {$lockedSubmission->week_number}: {$lockedSubmission->revision_reason}",
            ]);

            ActivityLog::record(
                $guide->id,
                'revision_requested',
                "Requested revision on submission #{$lockedSubmission->id} (Week {$lockedSubmission->week_number})."
            );

            return $lockedSubmission->fresh(['project', 'student', 'evaluation', 'revisionRequester']);
        });

        return response()->json([
            'submission' => $updated->toFrontendArray(),
        ]);
    }

    public function createProjectTask(Request $request, string $id): JsonResponse
    {
        $project = $this->resolveProject($id);
        if (! $project) {
            return response()->json(['message' => 'Project not found.'], 404);
        }

        $this->authorize('view', $project);

        $input = [
            'week_number' => $request->input('week_number', $request->input('weekNumber')),
            'title' => $request->input('title'),
            'description' => $request->input('description'),
            'due_date' => $request->input('due_date', $request->input('dueDate')),
        ];

        $validated = validator($input, [
            'week_number' => ['required', 'integer', 'min:1', 'max:52'],
            'title' => ['required', 'string', 'max:255'],
            'description' => ['required', 'string', 'max:5000'],
            'due_date' => ['required', 'date'],
        ])->validate();

        $guide = $request->user();

        $task = DB::transaction(function () use ($project, $guide, $validated) {
            $created = WeeklyTask::create([
                'project_id' => $project->id,
                'week_number' => (int) $validated['week_number'],
                'title' => trim($validated['title']),
                'description' => trim($validated['description']),
                'due_date' => $validated['due_date'],
            ]);

            Notification::create([
                'user_id' => $project->student_id,
                'title' => "New Week {$created->week_number} Task Assigned",
                'message' => "{$created->title} (Due: {$created->due_date->format('Y-m-d')})",
            ]);

            ActivityLog::record(
                $guide->id,
                'guide_task_created',
                "Assigned Week {$created->week_number} task '{$created->title}' to {$project->project_code}."
            );

            return $created;
        });

        return response()->json([
            'task' => $task->fresh('project')->toFrontendArray(),
        ], 201);
    }

    private function resolveProject(string $identifier): ?Project
    {
        if (ctype_digit($identifier)) {
            return Project::find((int) $identifier);
        }

        return Project::where('project_code', $identifier)->first();
    }
}
