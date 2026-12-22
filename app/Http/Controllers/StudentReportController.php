<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\AssessmentAttendance;
use App\Models\Notification;
use App\Models\Project;
use App\Models\StudentProject;
use App\Models\Submission;
use App\Models\WeeklyTask;
use App\Services\GoogleDriveService;
use Illuminate\Foundation\Auth\Access\AuthorizesRequests;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\StreamedResponse;

class StudentReportController extends Controller
{
    use AuthorizesRequests;

    public function __construct(private readonly GoogleDriveService $storageService)
    {
    }

    public function index(Request $request): JsonResponse
    {
        $submissions = Submission::with(['project', 'student', 'evaluation'])
            ->where('student_id', $request->user()->id)
            ->orderByDesc('submitted_at')
            ->orderByDesc('id')
            ->get()
            ->map->toFrontendArray()
            ->values();

        return response()->json([
            'submissions' => $submissions,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();

        $studentProject = StudentProject::with('project')
            ->where('student_id', $user->id)
            ->latest('id')
            ->first();

        $project = $studentProject?->project
            ?? Project::where('student_id', $user->id)->latest('id')->first();

        if (! $project) {
            return response()->json([
                'message' => 'You must have an allocated project before submitting weekly reports.',
            ], 422);
        }

        $requestedStudentId = $request->input('student_id', $request->input('studentId'));
        if ($requestedStudentId !== null && (int) $requestedStudentId !== (int) $user->id) {
            return response()->json([
                'message' => 'You cannot submit weekly reports on behalf of another student.',
            ], 403);
        }

        $requestedProject = $request->input('project_id', $request->input('projectId'));
        if ($requestedProject !== null && $requestedProject !== '') {
            $matchesProject = (string) $requestedProject === (string) $project->id
                || (string) $requestedProject === (string) $project->project_code;
            if (! $matchesProject) {
                return response()->json([
                    'message' => 'You cannot submit reports to an unrelated project.',
                ], 403);
            }
        }

        $input = [
            'task_id' => $request->input('task_id', $request->input('taskId')),
            'week_number' => $request->input('week_number', $request->input('weekNumber')),
            'task_title' => $request->input('task_title', $request->input('taskTitle')),
            'hours_worked' => $request->input('hours_worked', $request->input('hoursWorked')),
            'summary' => $request->input('summary'),
            'challenges' => $request->input('challenges'),
            'work_mode' => strtolower((string) $request->input('work_mode', $request->input('workMode', Submission::WORK_MODE_ONLINE))),
            'file' => $request->file('file') ?? $request->file('attachment'),
        ];

        $maxKb = config('internship.report_max_size_kb', 5120);

        $validated = validator($input, [
            'task_id' => ['nullable', 'integer', 'exists:weekly_tasks,id'],
            'week_number' => ['required', 'integer', 'min:1', 'max:52'],
            'task_title' => ['nullable', 'string', 'max:255'],
            'hours_worked' => ['required', 'integer', 'min:1', 'max:80'],
            'summary' => ['required', 'string', 'max:5000'],
            'challenges' => ['nullable', 'string', 'max:2000'],
            'work_mode' => ['required', 'string', 'in:online,offline,hybrid'],
            'file' => [
                'required',
                'file',
                'mimes:pdf,doc,docx',
                "max:{$maxKb}",
                function (string $attribute, mixed $value, \Closure $fail) {
                    if ($value && method_exists($value, 'getSize') && (int) $value->getSize() < 1) {
                        $fail('The uploaded file cannot be empty.');
                    }
                },
            ],
        ])->validate();

        $weeklyTask = null;
        if (! empty($validated['task_id'])) {
            $weeklyTask = WeeklyTask::where('id', $validated['task_id'])
                ->where(function ($query) use ($project, $studentProject) {
                    if ($studentProject) {
                        $query->where('student_project_id', $studentProject->id);
                    }
                    $query->orWhere('project_id', $project->id)
                        ->orWhereNull('project_id');
                })
                ->first();

            if (! $weeklyTask) {
                return response()->json([
                    'message' => 'Selected weekly task is not assigned to your project.',
                ], 422);
            }
        } elseif ($studentProject) {
            $weeklyTask = WeeklyTask::where('student_project_id', $studentProject->id)
                ->where('week_number', (int) $validated['week_number'])
                ->first();
        }

        $taskTitle = "Week {$validated['week_number']}";

        $submission = DB::transaction(function () use ($user, $project, $studentProject, $weeklyTask, $validated, $taskTitle) {
            $fileMeta = $this->storageService->storeReportFile(
                $validated['file'],
                $project,
                (int) $validated['week_number']
            );

            $previousSubmission = Submission::where('project_id', $project->id)
                ->where('student_id', $user->id)
                ->where('week_number', (int) $validated['week_number'])
                ->orderByDesc('revision_number')
                ->orderByDesc('id')
                ->first();

            $revisionNumber = $previousSubmission ? ((int) $previousSubmission->revision_number + 1) : 1;

            if ($previousSubmission && $previousSubmission->status === Submission::STATUS_REVISION_REQUIRED) {
                $previousSubmission->update([
                    'weekly_task_id' => $weeklyTask?->id ?? $previousSubmission->weekly_task_id,
                    'task_title' => $taskTitle,
                    'summary' => trim($validated['summary']),
                    'hours_worked' => (int) $validated['hours_worked'],
                    'challenges' => $validated['challenges'] ? trim($validated['challenges']) : null,
                    'work_mode' => $validated['work_mode'],
                    'attachment_name' => $fileMeta['attachment_name'],
                    'attachment_path' => $fileMeta['attachment_path'],
                    'file_type' => $fileMeta['file_type'],
                    'file_size' => $fileMeta['file_size'],
                    'submitted_at' => now(),
                    'status' => Submission::STATUS_SUBMITTED,
                    'revision_number' => $revisionNumber,
                ]);
                $created = $previousSubmission->fresh();
            } else {
                $created = Submission::create([
                    'project_id' => $project->id,
                    'student_project_id' => $studentProject?->id,
                    'student_id' => $user->id,
                    'weekly_task_id' => $weeklyTask?->id,
                    'week_number' => (int) $validated['week_number'],
                    'task_title' => $taskTitle,
                    'summary' => trim($validated['summary']),
                    'hours_worked' => (int) $validated['hours_worked'],
                    'challenges' => $validated['challenges'] ? trim($validated['challenges']) : null,
                    'work_mode' => $validated['work_mode'],
                    'attachment_name' => $fileMeta['attachment_name'],
                    'attachment_path' => $fileMeta['attachment_path'],
                    'file_type' => $fileMeta['file_type'],
                    'file_size' => $fileMeta['file_size'],
                    'submitted_at' => now(),
                    'status' => Submission::STATUS_SUBMITTED,
                    'revision_number' => $revisionNumber,
                    'parent_submission_id' => $previousSubmission?->id,
                ]);
            }

            $notifTitle = $revisionNumber > 1
                ? "Revised Week {$created->week_number} Report Submitted"
                : 'New Weekly Report Submitted';

            Notification::create([
                'user_id' => $project->guide_id,
                'title' => $notifTitle,
                'message' => "{$user->name} submitted Week {$created->week_number} report (Rev {$revisionNumber}) for {$project->project_code}.",
            ]);

            ActivityLog::record(
                $user->id,
                'report_submitted',
                "Submitted Week {$created->week_number} report ({$created->attachment_name}) for {$project->project_code}."
            );

            return $created;
        });

        return response()->json([
            'submission' => $submission->toFrontendArray(),
            'project' => $project->fresh(['student.studentProfile', 'guide', 'company', 'internshipRequest', 'submissions'])->toFrontendArray(),
        ], 201);
    }

    public function updateWorkMode(Request $request, Submission $submission): JsonResponse
    {
        if ((int) $submission->student_id !== (int) $request->user()->id) {
            return response()->json([
                'message' => 'You can only update work mode for your own submissions.',
            ], 403);
        }

        $validated = validator([
            'work_mode' => strtolower((string) $request->input('work_mode', $request->input('workMode'))),
        ], [
            'work_mode' => ['required', 'string', 'in:online,offline,hybrid'],
        ])->validate();

        DB::transaction(function () use ($submission, $validated, $request) {
            Submission::where('project_id', $submission->project_id)
                ->where('week_number', $submission->week_number)
                ->update(['work_mode' => $validated['work_mode']]);

            ActivityLog::record(
                $request->user()->id,
                'work_mode_updated',
                "Updated Week {$submission->week_number} work mode to {$validated['work_mode']}."
            );
        });

        $freshSubmission = $submission->fresh(['project', 'student', 'evaluation', 'revisionRequester']);

        return response()->json([
            'submission' => $freshSubmission->toFrontendArray(),
            'project' => $freshSubmission->project->fresh(['student.studentProfile', 'guide', 'company', 'internshipRequest', 'submissions'])->toFrontendArray(),
        ]);
    }

    public function download(Request $request, Submission $submission): StreamedResponse|JsonResponse
    {
        $this->authorize('view', $submission);

        $stream = $this->storageService->downloadSubmission($submission, $request->boolean('inline'));

        if (! $stream) {
            return response()->json([
                'message' => 'Uploaded report file not found.',
            ], 404);
        }

        return $stream;
    }

    public function attendances(Request $request): JsonResponse
    {
        $user = $request->user();

        $attendances = AssessmentAttendance::with(['student.studentProfile', 'project', 'guide'])
            ->where('student_id', $user->id)
            ->orderBy('week_number')
            ->get()
            ->map->toFrontendArray()
            ->values();

        $summary = [
            'total' => $attendances->count(),
            'online' => $attendances->where('attendanceType', AssessmentAttendance::TYPE_ONLINE)->count(),
            'offline' => $attendances->where('attendanceType', AssessmentAttendance::TYPE_OFFLINE)->count(),
            'absent' => $attendances->where('attendanceType', AssessmentAttendance::TYPE_ABSENT)->count(),
        ];

        return response()->json([
            'attendances' => $attendances,
            'summary' => $summary,
        ]);
    }
}
