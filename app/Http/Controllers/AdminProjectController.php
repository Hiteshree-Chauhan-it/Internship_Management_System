<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\InternshipRequest;
use App\Models\Notification;
use App\Models\Project;
use App\Models\ProjectGuide;
use App\Models\StudentProject;
use App\Models\Technology;
use App\Models\User;
use App\Services\CompanyProjectMatchingService;
use App\Services\WeeklyAssignmentGenerator;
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

    public function allocateGuide(
        Request $request,
        InternshipRequest $internshipRequest,
        WeeklyAssignmentGenerator $generator,
        CompanyProjectMatchingService $matchingService
    ): JsonResponse {
        $input = [
            'guide_id' => $request->input('guide_id', $request->input('guideId')),
            'title' => $request->input('title', $request->input('projectTitle')),
            'shared_project_id' => $request->input('shared_project_id', $request->input('sharedProjectId')),
        ];

        $validated = validator($input, [
            'guide_id' => ['required', 'integer', 'exists:users,id'],
            'title' => ['nullable', 'string', 'max:255'],
            'shared_project_id' => ['nullable', 'string', 'max:40'],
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

        $result = DB::transaction(function () use ($internshipRequest, $guide, $admin, $validated, $generator, $matchingService) {
            $lockedRequest = InternshipRequest::whereKey($internshipRequest->id)->lockForUpdate()->first();

            $existingStudentAssignment = StudentProject::where('internship_request_id', $lockedRequest->id)->lockForUpdate()->first();
            $existingProject = Project::where('internship_request_id', $lockedRequest->id)->lockForUpdate()->first();
            if ($existingProject || $existingStudentAssignment) {
                return ['conflict' => true];
            }

            // Ensure centralized canonical Company record exists on approval + allocation (never on pending/rejected)
            if ($lockedRequest->internship_type !== InternshipRequest::TYPE_INHOUSE && ! empty($lockedRequest->company_name)) {
                $canonicalCompany = $matchingService->findOrCreateCanonicalCompany(
                    $lockedRequest->company_id,
                    $lockedRequest->company_name,
                    $lockedRequest->location,
                    $lockedRequest->company_website,
                    $lockedRequest->company_linkedin
                );
                if ($lockedRequest->company_id !== $canonicalCompany->id || $lockedRequest->company_name !== $canonicalCompany->name) {
                    $lockedRequest->update([
                        'company_id' => $canonicalCompany->id,
                        'company_name' => $canonicalCompany->name,
                    ]);
                }
            }

            $sharedProject = null;
            if (! empty($validated['shared_project_id'])) {
                $sharedProject = $this->resolveProject((string) $validated['shared_project_id']);
                if (! $sharedProject) {
                    return ['shared_not_found' => true];
                }
            }

            if ($sharedProject) {
                $project = $sharedProject;
                $project->update(['is_shared' => true]);

                $alreadyMember = StudentProject::where('student_id', $lockedRequest->student_id)
                    ->where('project_id', $project->id)
                    ->exists();
                if ($alreadyMember) {
                    return ['conflict' => true];
                }

                $studentProject = StudentProject::create([
                    'student_id' => $lockedRequest->student_id,
                    'project_id' => $project->id,
                    'internship_request_id' => $lockedRequest->id,
                    'guide_id' => $project->guide_id,
                    'start_date' => $lockedRequest->start_date,
                    'end_date' => $lockedRequest->end_date,
                    'status' => StudentProject::STATUS_ACTIVE,
                    'allocated_at' => now(),
                ]);
            } else {
                if (empty(trim((string) ($validated['title'] ?? '')))) {
                    $validated['title'] = $lockedRequest->role_title;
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
                    'title' => trim((string) $validated['title']),
                    'description' => $lockedRequest->description,
                    'student_id' => $lockedRequest->student_id,
                    'company_id' => $lockedRequest->company_id,
                    'guide_id' => $guide->id,
                    'status' => Project::STATUS_ACTIVE,
                    'is_shared' => false,
                    'allocated_at' => now(),
                ]);

                $studentProject = StudentProject::create([
                    'student_id' => $lockedRequest->student_id,
                    'project_id' => $project->id,
                    'internship_request_id' => $lockedRequest->id,
                    'guide_id' => $guide->id,
                    'start_date' => $lockedRequest->start_date,
                    'end_date' => $lockedRequest->end_date,
                    'status' => StudentProject::STATUS_ACTIVE,
                    'allocated_at' => now(),
                ]);

                ProjectGuide::create([
                    'project_id' => $project->id,
                    'guide_id' => $guide->id,
                    'assigned_by' => $admin->id,
                    'assigned_at' => now(),
                ]);

                if (! empty($lockedRequest->technology_stack)) {
                    Technology::syncForProject($project, $lockedRequest->technology_stack);
                }
            }

            $generatedCount = $generator->generateForStudentProject($studentProject);

            $lockedRequest->loadMissing('student');

            Notification::create([
                'user_id' => $lockedRequest->student_id,
                'title' => 'Guide & Project Allocated',
                'message' => "{$project->guide?->name} has been assigned to your project {$project->project_code}. {$generatedCount} weekly assignments generated.",
            ]);

            $contextLabel = $lockedRequest->company_name ?: "In-House ({$lockedRequest->course_name})";
            Notification::create([
                'user_id' => $project->guide_id,
                'title' => $sharedProject ? 'Student Added to Shared Project' : 'New Project Assigned',
                'message' => "Student {$lockedRequest->student?->name} allocated to {$project->project_code} ({$contextLabel}).",
            ]);

            ActivityLog::record(
                $admin->id,
                'project_allocated',
                "Allocated {$lockedRequest->student?->name} to {$project->project_code} and generated {$generatedCount} weekly assignments."
            );

            return ['project' => $project];
        });

        if (! empty($result['shared_not_found'])) {
            return response()->json([
                'message' => 'Selected shared project was not found.',
            ], 404);
        }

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
            'project' => $project->fresh(['student.studentProfile', 'guide', 'company', 'internshipRequest', 'submissions', 'studentProjects.student.studentProfile'])->toFrontendArray(),
        ]);
    }

    public function generateAssignments(string $id, WeeklyAssignmentGenerator $generator): JsonResponse
    {
        $project = $this->resolveProject($id);
        if (! $project) {
            return response()->json(['message' => 'Project not found.'], 404);
        }

        $studentProjects = StudentProject::where('project_id', $project->id)->get();
        $totalCreated = 0;
        foreach ($studentProjects as $sp) {
            $totalCreated += $generator->generateForStudentProject($sp);
        }

        return response()->json([
            'generatedCount' => $totalCreated,
            'message' => "{$totalCreated} weekly assignment(s) generated.",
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
