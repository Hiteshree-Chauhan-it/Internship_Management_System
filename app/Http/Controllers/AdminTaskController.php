<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Notification;
use App\Models\Project;
use App\Models\WeeklyTask;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AdminTaskController extends Controller
{
    public function index(): JsonResponse
    {
        $tasks = WeeklyTask::with('project')
            ->orderBy('week_number')
            ->orderBy('id')
            ->get()
            ->map->toFrontendArray()
            ->values();

        return response()->json([
            'tasks' => $tasks,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $projectIdentifier = $request->input('project_id', $request->input('projectId'));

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

        $project = null;
        if ($projectIdentifier !== null && $projectIdentifier !== '') {
            $project = ctype_digit((string) $projectIdentifier)
                ? Project::find((int) $projectIdentifier)
                : Project::where('project_code', (string) $projectIdentifier)->first();

            if (! $project) {
                return response()->json([
                    'message' => 'Target project not found.',
                ], 404);
            }
        }

        $admin = $request->user();

        $task = DB::transaction(function () use ($validated, $project, $admin) {
            $created = WeeklyTask::create([
                'project_id' => $project?->id,
                'week_number' => (int) $validated['week_number'],
                'title' => trim($validated['title']),
                'description' => trim($validated['description']),
                'due_date' => $validated['due_date'],
            ]);

            if ($project) {
                Notification::create([
                    'user_id' => $project->student_id,
                    'title' => "New Week {$created->week_number} Task Assigned",
                    'message' => "{$created->title} (Due: {$created->due_date->format('Y-m-d')})",
                ]);
            }

            ActivityLog::record(
                $admin->id,
                'weekly_task_created',
                "Created Week {$created->week_number} task: {$created->title}."
            );

            return $created;
        });

        return response()->json([
            'task' => $task->fresh('project')->toFrontendArray(),
        ], 201);
    }

    public function destroy(Request $request, WeeklyTask $weeklyTask): JsonResponse
    {
        $title = $weeklyTask->title;
        $week = $weeklyTask->week_number;

        // Soft-delete preserves existing submissions referencing this task while removing it from active task lists.
        $weeklyTask->delete();

        ActivityLog::record(
            $request->user()->id,
            'weekly_task_deleted',
            "Removed Week {$week} task: {$title}."
        );

        return response()->json([
            'deleted' => true,
        ]);
    }
}
