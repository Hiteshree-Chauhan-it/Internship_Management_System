<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\AssessmentAttendance;
use App\Models\Evaluation;
use App\Models\Notification;
use App\Models\Project;
use App\Models\StudentProject;
use App\Models\Submission;
use App\Models\WeeklyTask;
use App\Services\WeeklyAssignmentGenerator;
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
        $this->ensureStudentProjectsSynced($guide->id);

        $projects = Project::with(['student.studentProfile', 'guide', 'company', 'internshipRequest', 'submissions', 'studentProjects.student.studentProfile'])
            ->where('guide_id', $guide->id)
            ->orderByDesc('id')
            ->get();

        $projectIds = $projects->pluck('id');

        $submissions = Submission::with(['project', 'student', 'evaluation', 'revisionRequester'])
            ->where(function ($q) use ($projectIds, $guide) {
                $q->whereIn('project_id', $projectIds)
                    ->orWhereHas('studentProject', fn ($sp) => $sp->where('guide_id', $guide->id));
            })
            ->orderByDesc('submitted_at')
            ->orderByDesc('id')
            ->get()
            ->map->toFrontendArray()
            ->values();

        $studentProjects = StudentProject::with(['student.studentProfile', 'project.company', 'guide', 'internshipRequest', 'submissions'])
            ->where('guide_id', $guide->id)
            ->orderBy('id')
            ->get()
            ->map->toFrontendArray()
            ->values();

        return response()->json([
            'projects' => $projects->map->toFrontendArray()->values(),
            'studentProjects' => $studentProjects,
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

        $project->load([
            'student.studentProfile',
            'guide',
            'company',
            'internshipRequest.project',
            'studentProjects.student.studentProfile',
            'studentProjects.internshipRequest',
        ]);

        $studentProjects = $project->studentProjects
            ->map->toFrontendArray()
            ->values();

        $submissions = Submission::with(['project', 'student', 'evaluation', 'revisionRequester'])
            ->where('project_id', $project->id)
            ->orderByDesc('revision_number')
            ->orderByDesc('submitted_at')
            ->orderByDesc('id')
            ->get()
            ->unique(fn (Submission $s) => $s->student_id.'-'.$s->week_number)
            ->map->toFrontendArray()
            ->values();

        $tasks = WeeklyTask::with('project')
            ->where(function ($query) use ($project) {
                $query->where('project_id', $project->id)
                    ->orWhereNull('project_id');
            })
            ->orderBy('week_number')
            ->orderBy('id')
            ->get()
            ->map->toFrontendArray()
            ->values();

        $attendances = AssessmentAttendance::with(['student.studentProfile', 'project', 'guide'])
            ->where('project_id', $project->id)
            ->orderBy('week_number')
            ->get()
            ->map->toFrontendArray()
            ->values();

        return response()->json([
            'project' => $project->toFrontendArray(),
            'student' => $project->student?->toFrontendArray(),
            'studentProjects' => $studentProjects,
            'request' => $project->internshipRequest?->toFrontendArray(),
            'submissions' => $submissions,
            'tasks' => $tasks,
            'attendances' => $attendances,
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

        $totalMarksInput = (int) $request->input('total_marks', $request->input('totalMarks', 100));
        $input = [
            'marks' => $request->input('marks'),
            'total_marks' => $totalMarksInput,
            'assessment_type' => strtolower((string) $request->input('assessment_type', $request->input('assessmentType', AssessmentAttendance::TYPE_ONLINE))),
            'assessment_date' => $request->input('assessment_date', $request->input('assessmentDate', now()->toDateString())),
            'feedback' => $request->input('feedback', $request->input('guideFeedback')),
        ];

        $validated = validator($input, [
            'total_marks' => ['required', 'integer', 'min:1', 'max:100'],
            'marks' => ['required', 'integer', 'min:0', "max:{$totalMarksInput}"],
            'assessment_type' => ['required', 'string', 'in:online,offline,absent'],
            'assessment_date' => ['required', 'date'],
            'feedback' => ['required', 'string', 'max:3000'],
        ])->validate();

        $guide = $request->user();

        $updated = DB::transaction(function () use ($submission, $guide, $validated) {
            $lockedSubmission = Submission::whereKey($submission->id)->lockForUpdate()->first();

            $studentProjectId = $lockedSubmission->student_project_id;
            if (! $studentProjectId) {
                $sp = StudentProject::where('project_id', $lockedSubmission->project_id)
                    ->where('student_id', $lockedSubmission->student_id)
                    ->first();
                $studentProjectId = $sp?->id;
            }

            Evaluation::updateOrCreate(
                ['submission_id' => $lockedSubmission->id],
                [
                    'student_id' => $lockedSubmission->student_id,
                    'student_project_id' => $studentProjectId,
                    'guide_id' => $guide->id,
                    'marks' => (int) $validated['marks'],
                    'total_marks' => (int) $validated['total_marks'],
                    'assessment_type' => $validated['assessment_type'],
                    'feedback' => trim($validated['feedback']),
                    'evaluated_at' => now(),
                ]
            );

            $lockedSubmission->update([
                'status' => Submission::STATUS_EVALUATED,
            ]);

            if ($studentProjectId) {
                AssessmentAttendance::updateOrCreate(
                    [
                        'student_project_id' => $studentProjectId,
                        'week_number' => (int) $lockedSubmission->week_number,
                    ],
                    [
                        'student_id' => $lockedSubmission->student_id,
                        'project_id' => $lockedSubmission->project_id,
                        'weekly_task_id' => $lockedSubmission->weekly_task_id,
                        'guide_id' => $guide->id,
                        'attendance_type' => $validated['assessment_type'],
                        'assessment_date' => $validated['assessment_date'],
                        'remarks' => trim($validated['feedback']),
                    ]
                );
            }

            Notification::create([
                'user_id' => $lockedSubmission->student_id,
                'title' => "Week {$lockedSubmission->week_number} Report Evaluated",
                'message' => "You received {$validated['marks']}/{$validated['total_marks']} marks (Mode: ".strtoupper($validated['assessment_type']).") for Week {$lockedSubmission->week_number}.",
            ]);

            ActivityLog::record(
                $guide->id,
                'submission_evaluated',
                "Evaluated submission #{$lockedSubmission->id} (Week {$lockedSubmission->week_number}) with {$validated['marks']}/{$validated['total_marks']} ({$validated['assessment_type']})."
            );

            return $lockedSubmission->fresh(['project', 'student', 'evaluation', 'revisionRequester']);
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

    public function weeklyTasks(Request $request, WeeklyAssignmentGenerator $generator): JsonResponse
    {
        $guide = $request->user();
        $this->ensureStudentProjectsSynced($guide->id);

        $studentProjects = StudentProject::with(['student.studentProfile', 'project', 'internshipRequest'])
            ->where('guide_id', $guide->id)
            ->orderBy('id')
            ->get();

        foreach ($studentProjects as $sp) {
            if (! $sp->weeklyTasks()->exists()) {
                $generator->generateForStudentProject($sp);
            }
        }

        $spIds = $studentProjects->pluck('id');
        $projectIds = $studentProjects->pluck('project_id')->unique()->values();

        $tasksQuery = WeeklyTask::with(['project', 'student.studentProfile', 'studentProject'])
            ->whereIn('student_project_id', $spIds);

        if ($request->filled('student_id') && $request->query('student_id') !== 'all') {
            $tasksQuery->where('student_id', (int) $request->query('student_id'));
        }
        if ($request->filled('project_id') && $request->query('project_id') !== 'all') {
            $proj = $this->resolveProject((string) $request->query('project_id'));
            if ($proj) {
                $tasksQuery->where('project_id', $proj->id);
            }
        }
        if ($request->filled('week_number') && $request->query('week_number') !== 'all') {
            $tasksQuery->where('week_number', (int) $request->query('week_number'));
        }

        $tasks = $tasksQuery
            ->orderBy('week_number')
            ->orderBy('student_id')
            ->get();

        $submissions = Submission::with(['project', 'student', 'evaluation', 'revisionRequester'])
            ->where(function ($q) use ($spIds, $projectIds) {
                $q->whereIn('student_project_id', $spIds)
                    ->orWhereIn('project_id', $projectIds);
            })
            ->orderByDesc('revision_number')
            ->orderByDesc('id')
            ->get();

        $statusFilter = $request->filled('submission_status') && $request->query('submission_status') !== 'all'
            ? strtolower((string) $request->query('submission_status'))
            : null;

        $rows = $tasks->map(function (WeeklyTask $task) use ($submissions) {
            $latestSub = $submissions->first(function (Submission $s) use ($task) {
                $matchesSp = $s->student_project_id && (int) $s->student_project_id === (int) $task->student_project_id;
                $matchesStudentProj = (int) $s->student_id === (int) $task->student_id
                    && (int) $s->project_id === (int) $task->project_id;

                return ($matchesSp || $matchesStudentProj)
                    && (int) $s->week_number === (int) $task->week_number;
            });

            $subStatus = $latestSub ? $latestSub->status : 'pending';

            return [
                'id' => $task->id,
                'studentProjectId' => $task->student_project_id,
                'studentId' => $task->student_id,
                'rollNo' => $task->student?->studentProfile?->roll_no ?? '—',
                'studentName' => $task->student?->name ?? '',
                'projectId' => $task->project?->project_code ?? '',
                'projectTitle' => $task->project?->title ?? '',
                'weekNumber' => (int) $task->week_number,
                'description' => $task->description,
                'assignedDate' => $task->assigned_date?->format('Y-m-d') ?? '',
                'dueDate' => $task->due_date?->format('Y-m-d') ?? '',
                'submissionStatus' => $subStatus,
                'submission' => $latestSub?->toFrontendArray(),
            ];
        })->filter(function (array $row) use ($statusFilter) {
            if (! $statusFilter) {
                return true;
            }
            return $row['submissionStatus'] === $statusFilter;
        })->values();

        return response()->json([
            'tasks' => $rows,
            'students' => $studentProjects->map->toFrontendArray()->values(),
            'projects' => Project::with(['submissions', 'studentProjects'])
                ->where('guide_id', $guide->id)
                ->orderBy('project_code')
                ->get()
                ->map->toFrontendArray()
                ->values(),
        ]);
    }

    public function attendances(Request $request): JsonResponse
    {
        $guide = $request->user();
        $this->ensureStudentProjectsSynced($guide->id);

        $assignedStudents = StudentProject::with(['student.studentProfile', 'project', 'guide'])
            ->where('guide_id', $guide->id)
            ->orderBy('id')
            ->get();

        $projects = Project::with(['student.studentProfile', 'guide', 'company', 'internshipRequest', 'studentProjects.student.studentProfile'])
            ->where('guide_id', $guide->id)
            ->orderBy('project_code')
            ->get();

        $query = AssessmentAttendance::with(['student.studentProfile', 'project', 'guide'])
            ->where('guide_id', $guide->id);

        if ($request->filled('student_id') && $request->query('student_id') !== 'all') {
            $query->where('student_id', (int) $request->query('student_id'));
        }
        if ($request->filled('project_id') && $request->query('project_id') !== 'all') {
            $proj = $this->resolveProject((string) $request->query('project_id'));
            if ($proj) {
                $query->where('project_id', $proj->id);
            }
        }
        if ($request->filled('week_number') && $request->query('week_number') !== 'all') {
            $query->where('week_number', (int) $request->query('week_number'));
        }
        if ($request->filled('attendance_type') && $request->query('attendance_type') !== 'all') {
            $query->where('attendance_type', strtolower((string) $request->query('attendance_type')));
        }

        $attendances = $query
            ->orderBy('week_number')
            ->orderBy('student_id')
            ->get()
            ->map->toFrontendArray()
            ->values();

        $allGuideAttendances = AssessmentAttendance::where('guide_id', $guide->id)->get();

        $summaries = $assignedStudents->map(function (StudentProject $sp) use ($allGuideAttendances) {
            $records = $allGuideAttendances->where('student_project_id', $sp->id);
            $total = $records->count();
            $online = $records->where('attendance_type', AssessmentAttendance::TYPE_ONLINE)->count();
            $offline = $records->where('attendance_type', AssessmentAttendance::TYPE_OFFLINE)->count();
            $absent = $records->where('attendance_type', AssessmentAttendance::TYPE_ABSENT)->count();
            $present = $online + $offline;

            return [
                'studentProjectId' => $sp->id,
                'studentId' => $sp->student_id,
                'studentName' => $sp->student?->name ?? '',
                'rollNo' => $sp->student?->studentProfile?->roll_no ?? '',
                'projectId' => $sp->project?->project_code ?? '',
                'projectTitle' => $sp->project?->title ?? '',
                'total' => $total,
                'online' => $online,
                'offline' => $offline,
                'absent' => $absent,
                'attendanceRate' => $total > 0 ? round(($present / $total) * 100, 1) : 0,
            ];
        })->values();

        return response()->json([
            'attendances' => $attendances,
            'students' => $assignedStudents->map->toFrontendArray()->values(),
            'projects' => $projects->map->toFrontendArray()->values(),
            'summaries' => $summaries,
        ]);
    }

    public function recordBulkAttendance(Request $request): JsonResponse
    {
        $guide = $request->user();

        $validated = $request->validate([
            'project_id' => ['required', 'string'],
            'week_number' => ['required', 'integer', 'min:1', 'max:52'],
            'assessment_date' => ['required', 'date'],
            'records' => ['required', 'array', 'min:1'],
            'records.*.student_project_id' => ['required', 'integer', 'exists:student_projects,id'],
            'records.*.attendance_type' => ['required', 'string', 'in:online,offline,absent'],
            'records.*.remarks' => ['nullable', 'string', 'max:2000'],
        ]);

        $project = $this->resolveProject($validated['project_id']);
        if (! $project || (int) $project->guide_id !== (int) $guide->id) {
            return response()->json([
                'message' => 'You can only manage attendance for projects assigned to you.',
            ], 403);
        }

        $saved = DB::transaction(function () use ($validated, $project, $guide) {
            $results = [];
            foreach ($validated['records'] as $entry) {
                $sp = StudentProject::where('id', $entry['student_project_id'])
                    ->where('project_id', $project->id)
                    ->where('guide_id', $guide->id)
                    ->first();

                if (! $sp) {
                    continue;
                }

                $weeklyTask = WeeklyTask::where('student_project_id', $sp->id)
                    ->where('week_number', (int) $validated['week_number'])
                    ->first();

                $record = AssessmentAttendance::updateOrCreate(
                    [
                        'student_project_id' => $sp->id,
                        'week_number' => (int) $validated['week_number'],
                    ],
                    [
                        'student_id' => $sp->student_id,
                        'project_id' => $sp->project_id,
                        'weekly_task_id' => $weeklyTask?->id,
                        'guide_id' => $guide->id,
                        'attendance_type' => strtolower($entry['attendance_type']),
                        'assessment_date' => $validated['assessment_date'],
                        'remarks' => ! empty($entry['remarks']) ? trim($entry['remarks']) : null,
                    ]
                );

                $results[] = $record->fresh(['student.studentProfile', 'project', 'guide'])->toFrontendArray();
            }

            ActivityLog::record(
                $guide->id,
                'attendance_recorded',
                "Saved Week {$validated['week_number']} attendance for {$project->project_code} (" . count($results) . ' student(s)).'
            );

            return $results;
        });

        return response()->json([
            'attendances' => $saved,
            'message' => 'Attendance saved successfully.',
        ]);
    }

    public function recordAttendance(Request $request): JsonResponse
    {
        $guide = $request->user();

        $input = [
            'student_project_id' => $request->input('student_project_id', $request->input('studentProjectId')),
            'week_number' => $request->input('week_number', $request->input('weekNumber')),
            'attendance_type' => strtolower((string) $request->input('attendance_type', $request->input('attendanceType'))),
            'assessment_date' => $request->input('assessment_date', $request->input('assessmentDate', now()->toDateString())),
            'remarks' => $request->input('remarks'),
        ];

        $validated = validator($input, [
            'student_project_id' => ['required', 'integer', 'exists:student_projects,id'],
            'week_number' => ['required', 'integer', 'min:1', 'max:52'],
            'attendance_type' => ['required', 'string', 'in:online,offline,absent'],
            'assessment_date' => ['required', 'date'],
            'remarks' => ['nullable', 'string', 'max:2000'],
        ])->validate();

        $studentProject = StudentProject::with('project')->findOrFail($validated['student_project_id']);

        if ((int) $studentProject->guide_id !== (int) $guide->id) {
            return response()->json([
                'message' => 'You can only manage attendance for students assigned to you.',
            ], 403);
        }

        $weeklyTask = WeeklyTask::where('student_project_id', $studentProject->id)
            ->where('week_number', (int) $validated['week_number'])
            ->first();

        $attendance = DB::transaction(function () use ($studentProject, $weeklyTask, $guide, $validated) {
            $record = AssessmentAttendance::updateOrCreate(
                [
                    'student_project_id' => $studentProject->id,
                    'week_number' => (int) $validated['week_number'],
                ],
                [
                    'student_id' => $studentProject->student_id,
                    'project_id' => $studentProject->project_id,
                    'weekly_task_id' => $weeklyTask?->id,
                    'guide_id' => $guide->id,
                    'attendance_type' => $validated['attendance_type'],
                    'assessment_date' => $validated['assessment_date'],
                    'remarks' => $validated['remarks'] ? trim($validated['remarks']) : null,
                ]
            );

            ActivityLog::record(
                $guide->id,
                'attendance_recorded',
                "Recorded {$validated['attendance_type']} attendance for student #{$studentProject->student_id} (Week {$validated['week_number']})."
            );

            return $record;
        });

        return response()->json([
            'attendance' => $attendance->fresh(['student.studentProfile', 'project', 'guide'])->toFrontendArray(),
        ]);
    }

    public function generateAssignments(Request $request, string $id, WeeklyAssignmentGenerator $generator): JsonResponse
    {
        $project = $this->resolveProject($id);
        if (! $project) {
            return response()->json(['message' => 'Project not found.'], 404);
        }

        $this->authorize('view', $project);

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

    private function ensureStudentProjectsSynced(int $guideId): void
    {
        $projects = Project::with('internshipRequest')
            ->where('guide_id', $guideId)
            ->get();

        foreach ($projects as $project) {
            if (! $project->student_id) {
                continue;
            }
            $sp = StudentProject::where('project_id', $project->id)
                ->where('student_id', $project->student_id)
                ->first();
            if (! $sp) {
                $sp = StudentProject::create([
                    'student_id' => $project->student_id,
                    'project_id' => $project->id,
                    'internship_request_id' => $project->internship_request_id,
                    'guide_id' => $project->guide_id,
                    'start_date' => $project->internshipRequest?->start_date,
                    'end_date' => $project->internshipRequest?->end_date,
                    'status' => $project->status ?? StudentProject::STATUS_ACTIVE,
                    'allocated_at' => $project->allocated_at ?? $project->created_at,
                ]);
            }

            // Ensure any older submissions for this student & project are linked to student_project_id
            Submission::where('project_id', $project->id)
                ->where('student_id', $project->student_id)
                ->whereNull('student_project_id')
                ->update(['student_project_id' => $sp->id]);
        }
    }

    private function resolveProject(string $identifier): ?Project
    {
        if (ctype_digit($identifier)) {
            return Project::find((int) $identifier);
        }

        return Project::where('project_code', $identifier)->first();
    }
}
