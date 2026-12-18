<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\InternshipRequest;
use App\Models\Notification;
use App\Models\Project;
use App\Models\ProjectGuide;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AdminProjectController extends Controller
{
    public function index(): JsonResponse
    {
        $projects = Project::with(['student.studentProfile', 'guide', 'company', 'internshipRequest'])
            ->orderByDesc('id')
            ->get()
            ->map->toFrontendArray()
            ->values();

        return response()->json([
            'projects' => $projects,
        ]);
    }

    public function allocateGuide(Request $request, InternshipRequest $internshipRequest): JsonResponse
    {
        $input = [
            'guide_id' => $request->input('guide_id', $request->input('guideId')),
            'title' => $request->input('title', $request->input('projectTitle')),
        ];

        $validated = validator($input, [
            'guide_id' => ['required', 'integer', 'exists:users,id'],
            'title' => ['required', 'string', 'max:255'],
        ])->validate();

        $guide = User::with('guideProfile')->find($validated['guide_id']);
        if (! $guide || $guide->role !== User::ROLE_GUIDE) {
            return response()->json([
                'message' => 'Selected user is not a valid faculty guide.',
            ], 422);
        }

        if ($internshipRequest->status !== InternshipRequest::STATUS_APPROVED) {
            return response()->json([
                'message' => 'Internship request must be approved before allocating a faculty guide.',
            ], 422);
        }

        $admin = $request->user();

        $result = DB::transaction(function () use ($internshipRequest, $guide, $admin, $validated) {
            $lockedRequest = InternshipRequest::whereKey($internshipRequest->id)->lockForUpdate()->first();

            $existingProject = Project::where('internship_request_id', $lockedRequest->id)->lockForUpdate()->first();
            if ($existingProject) {
                return ['conflict' => true];
            }

            $maxProjects = (int) ($guide->guideProfile?->max_projects ?? config('internship.default_guide_max_projects', 5));
            $currentWorkload = Project::where('guide_id', $guide->id)
                ->where('status', Project::STATUS_ACTIVE)
                ->count();

            if ($currentWorkload >= $maxProjects) {
                return [
                    'workload_exceeded' => true,
                    'max_projects' => $maxProjects,
                ];
            }

            $projectCode = $this->generateUniqueProjectCode();

            $project = Project::create([
                'project_code' => $projectCode,
                'internship_request_id' => $lockedRequest->id,
                'title' => trim($validated['title']),
                'student_id' => $lockedRequest->student_id,
                'company_id' => $lockedRequest->company_id,
                'guide_id' => $guide->id,
                'status' => Project::STATUS_ACTIVE,
                'allocated_at' => now(),
            ]);

            ProjectGuide::create([
                'project_id' => $project->id,
                'guide_id' => $guide->id,
                'assigned_by' => $admin->id,
                'assigned_at' => now(),
            ]);

            $lockedRequest->loadMissing('student');

            Notification::create([
                'user_id' => $lockedRequest->student_id,
                'title' => 'Guide & Project Allocated',
                'message' => "{$guide->name} has been assigned to your project {$project->project_code}.",
            ]);

            Notification::create([
                'user_id' => $guide->id,
                'title' => 'New Project Assigned',
                'message' => "You have been allocated {$project->project_code} ({$lockedRequest->student?->name} — {$lockedRequest->company_name}).",
            ]);

            ActivityLog::record(
                $admin->id,
                'project_allocated',
                "Created {$project->project_code} for request #{$lockedRequest->id} and assigned guide {$guide->name}."
            );

            return ['project' => $project];
        });

        if (! empty($result['conflict'])) {
            return response()->json([
                'message' => 'A project has already been allocated for this internship request.',
            ], 409);
        }

        if (! empty($result['workload_exceeded'])) {
            return response()->json([
                'message' => "Selected guide has reached their maximum workload ({$result['max_projects']} active projects).",
            ], 422);
        }

        $project = $result['project']->fresh(['student.studentProfile', 'guide', 'company', 'internshipRequest']);

        return response()->json([
            'project' => $project->toFrontendArray(),
            'projectId' => $project->project_code,
        ], 201);
    }

    public function reassignGuide(Request $request, string $id): JsonResponse
    {
        $project = $this->resolveProject($id);

        if (! $project) {
            return response()->json(['message' => 'Project not found.'], 404);
        }

        $input = [
            'guide_id' => $request->input('guide_id', $request->input('guideId')),
            'title' => $request->input('title', $request->input('projectTitle')),
        ];

        $validated = validator($input, [
            'guide_id' => ['required', 'integer', 'exists:users,id'],
            'title' => ['nullable', 'string', 'max:255'],
        ])->validate();

        $newGuide = User::with('guideProfile')->find($validated['guide_id']);
        if (! $newGuide || $newGuide->role !== User::ROLE_GUIDE) {
            return response()->json([
                'message' => 'Selected user is not a valid faculty guide.',
            ], 422);
        }

        $admin = $request->user();

        $result = DB::transaction(function () use ($project, $newGuide, $admin, $validated) {
            $lockedProject = Project::whereKey($project->id)->lockForUpdate()->first();
            $guideChanged = (int) $lockedProject->guide_id !== (int) $newGuide->id;

            if ($guideChanged) {
                $maxProjects = (int) ($newGuide->guideProfile?->max_projects ?? config('internship.default_guide_max_projects', 5));
                $currentWorkload = Project::where('guide_id', $newGuide->id)
                    ->where('status', Project::STATUS_ACTIVE)
                    ->count();

                if ($currentWorkload >= $maxProjects) {
                    return [
                        'workload_exceeded' => true,
                        'max_projects' => $maxProjects,
                    ];
                }

                ProjectGuide::where('project_id', $lockedProject->id)
                    ->whereNull('unassigned_at')
                    ->update(['unassigned_at' => now()]);

                ProjectGuide::create([
                    'project_id' => $lockedProject->id,
                    'guide_id' => $newGuide->id,
                    'assigned_by' => $admin->id,
                    'assigned_at' => now(),
                ]);

                $lockedProject->guide_id = $newGuide->id;
            }

            if (! empty($validated['title'])) {
                $lockedProject->title = trim($validated['title']);
            }

            $lockedProject->save();

            if ($guideChanged) {
                $lockedProject->loadMissing(['student', 'internshipRequest']);

                Notification::create([
                    'user_id' => $lockedProject->student_id,
                    'title' => 'Faculty Guide Updated',
                    'message' => "{$newGuide->name} is now assigned as your faculty guide for {$lockedProject->project_code}.",
                ]);

                Notification::create([
                    'user_id' => $newGuide->id,
                    'title' => 'Project Assigned',
                    'message' => "You have been assigned to {$lockedProject->project_code} ({$lockedProject->student?->name}).",
                ]);

                ActivityLog::record(
                    $admin->id,
                    'guide_reassigned',
                    "Reassigned {$lockedProject->project_code} to guide {$newGuide->name}."
                );
            }

            return ['project' => $lockedProject];
        });

        if (! empty($result['workload_exceeded'])) {
            return response()->json([
                'message' => "Selected guide has reached their maximum workload ({$result['max_projects']} active projects).",
            ], 422);
        }

        return response()->json([
            'project' => $result['project']->fresh(['student.studentProfile', 'guide', 'company', 'internshipRequest'])->toFrontendArray(),
        ]);
    }

    public function completeProject(Request $request, string $id): JsonResponse
    {
        $project = $this->resolveProject($id);
        if (! $project) {
            return response()->json(['message' => 'Project not found.'], 404);
        }

        $minWeeks = (int) config('internship.min_weekly_reports', 5);
        $completedWeeks = $project->completedWeeksCount();

        if ($completedWeeks < $minWeeks) {
            return response()->json([
                'message' => "Cannot grant final clearance. Student has submitted {$completedWeeks}/{$minWeeks} distinct weekly reports.",
            ], 422);
        }

        $admin = $request->user();

        DB::transaction(function () use ($project, $admin) {
            $project->update([
                'status' => Project::STATUS_COMPLETED,
            ]);

            Notification::create([
                'user_id' => $project->student_id,
                'title' => 'Internship Completed & Cleared',
                'message' => "Your internship project {$project->project_code} has been marked completed.",
            ]);

            Notification::create([
                'user_id' => $project->guide_id,
                'title' => 'Project Marked Completed',
                'message' => "Project {$project->project_code} has been cleared and marked completed.",
            ]);

            ActivityLog::record(
                $admin->id,
                'project_completed',
                "Marked project {$project->project_code} as completed."
            );
        });

        return response()->json([
            'project' => $project->fresh(['student.studentProfile', 'guide', 'company', 'internshipRequest', 'submissions'])->toFrontendArray(),
        ]);
    }

    private function resolveProject(string $identifier): ?Project
    {
        if (ctype_digit($identifier)) {
            return Project::find((int) $identifier);
        }

        return Project::where('project_code', $identifier)->first();
    }

    private function generateUniqueProjectCode(): string
    {
        $prefix = config('internship.project_code_prefix', 'PRJ');
        $year = config('internship.project_code_year', date('Y'));
        $pattern = "{$prefix}-{$year}-%";

        $existingCodes = Project::where('project_code', 'like', $pattern)
            ->lockForUpdate()
            ->pluck('project_code');

        $maxNumber = 0;
        foreach ($existingCodes as $code) {
            if (preg_match('/-(\d+)$/', $code, $matches)) {
                $num = (int) $matches[1];
                if ($num > $maxNumber) {
                    $maxNumber = $num;
                }
            }
        }

        $nextNumber = $maxNumber + 1;

        return sprintf('%s-%s-%03d', $prefix, $year, $nextNumber);
    }
}
