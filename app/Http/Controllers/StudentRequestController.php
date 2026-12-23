<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\AssessmentAttendance;
use App\Models\InternshipRequest;
use App\Models\Notification;
use App\Models\Project;
use App\Models\StudentProject;
use App\Models\Submission;
use App\Models\User;
use App\Models\WeeklyTask;
use App\Services\CompanyProjectMatchingService;
use App\Services\GoogleDriveService;
use App\Services\WeeklyAssignmentGenerator;
use Carbon\Carbon;
use Illuminate\Foundation\Auth\Access\AuthorizesRequests;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

class StudentRequestController extends Controller
{
    use AuthorizesRequests;

    public function __construct(
        private readonly CompanyProjectMatchingService $matchingService,
        private readonly GoogleDriveService $storageService,
        private readonly WeeklyAssignmentGenerator $assignmentGenerator
    ) {
    }

    public function companies(Request $request): JsonResponse
    {
        $companies = $this->matchingService
            ->searchCanonicalCompanies($request->query('q'), 15)
            ->map->toFrontendArray()
            ->values();

        return response()->json([
            'companies' => $companies,
        ]);
    }

    public function dashboard(Request $request): JsonResponse
    {
        $user = $request->user();

        $requests = InternshipRequest::with(['student.studentProfile', 'project', 'studentProject.project', 'faculty', 'company'])
            ->where('student_id', $user->id)
            ->orderByDesc('submitted_at')
            ->orderByDesc('id')
            ->get();

        $studentProject = StudentProject::with([
            'project.student.studentProfile',
            'project.guide.guideProfile',
            'project.company',
            'project.internshipRequest.company',
            'project.studentProjects.student.studentProfile',
            'internshipRequest.company',
        ])
            ->where('student_id', $user->id)
            ->latest('id')
            ->first();

        $project = $studentProject?->project
            ?? Project::with(['student.studentProfile', 'guide.guideProfile', 'company', 'internshipRequest.company', 'studentProjects.student.studentProfile'])
                ->where('student_id', $user->id)
                ->latest('id')
                ->first();

        $guide = $project?->guide?->toFrontendArray();

        $guides = User::with('guideProfile')
            ->where('role', User::ROLE_GUIDE)
            ->orderBy('name')
            ->get()
            ->map->toFrontendArray()
            ->values();

        $submissions = $user->submissions()
            ->with(['project', 'student', 'evaluation', 'revisionRequester'])
            ->orderByDesc('submitted_at')
            ->orderByDesc('id')
            ->get();

        if ($studentProject) {
            if (! $studentProject->weeklyTasks()->exists()) {
                $this->assignmentGenerator->generateForStudentProject($studentProject);
            }

            $tasks = WeeklyTask::with('project')
                ->where('student_project_id', $studentProject->id)
                ->orderBy('week_number')
                ->orderBy('id')
                ->get();
        } elseif ($project) {
            $tasks = WeeklyTask::with('project')
                ->where('project_id', $project->id)
                ->where(function ($q) use ($user) {
                    $q->where('student_id', $user->id)->orWhereNull('student_id');
                })
                ->orderBy('week_number')
                ->orderBy('id')
                ->get();
        } else {
            $tasks = collect();
        }

        $attendances = AssessmentAttendance::with(['student.studentProfile', 'project', 'guide'])
            ->where('student_id', $user->id)
            ->orderBy('week_number')
            ->get();

        $dashboardSummary = $this->buildDashboardSummary(
            $requests,
            $project,
            $studentProject,
            $tasks,
            $submissions,
            $attendances
        );

        return response()->json([
            'requests' => $requests->map->toFrontendArray()->values(),
            'project' => $project?->toFrontendArray(),
            'studentProject' => $studentProject?->toFrontendArray(),
            'guide' => $guide,
            'guides' => $guides,
            'submissions' => $submissions->map->toFrontendArray()->values(),
            'tasks' => $tasks->map->toFrontendArray()->values(),
            'attendances' => $attendances->map->toFrontendArray()->values(),
            'dashboardSummary' => $dashboardSummary,
        ]);
    }

    public function index(Request $request): JsonResponse
    {
        $requests = InternshipRequest::with(['student.studentProfile', 'project', 'studentProject.project', 'faculty', 'company'])
            ->where('student_id', $request->user()->id)
            ->orderByDesc('submitted_at')
            ->orderByDesc('id')
            ->get()
            ->map->toFrontendArray()
            ->values();

        return response()->json([
            'requests' => $requests,
        ]);
    }

    public function show(InternshipRequest $internshipRequest): JsonResponse
    {
        $this->authorize('view', $internshipRequest);

        return response()->json([
            'request' => $internshipRequest->toFrontendArray(),
        ]);
    }

    public function offerLetter(Request $request, InternshipRequest $internshipRequest): StreamedResponse|JsonResponse
    {
        $this->authorize('view', $internshipRequest);

        $stream = $this->storageService->downloadOfferLetter($internshipRequest, $request->boolean('inline'));

        if (! $stream) {
            return response()->json([
                'message' => 'Uploaded offer letter PDF not found.',
            ], 404);
        }

        return $stream;
    }

    public function store(Request $request): JsonResponse
    {
        $this->authorize('create', InternshipRequest::class);

        $internshipType = $request->input('internship_type', $request->input('internshipType', InternshipRequest::TYPE_ONLY_INTERNSHIP));

        $rawIsStipendBased = $request->input('is_stipend_based', $request->input('isStipendBased'));
        $normalizedIsStipendBased = $rawIsStipendBased === null || $rawIsStipendBased === ''
            ? null
            : filter_var($rawIsStipendBased, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);

        $normalized = [
            'internship_type' => $internshipType,
            'counsellor_name' => $request->input('counsellor_name', $request->input('counsellorName')),
            'counsellor_email' => $request->input('counsellor_email', $request->input('counsellorEmail')),
            'placement_status' => $request->input('placement_status', $request->input('placementStatus')),
            'eighth_sem_internship_status' => $request->input('eighth_sem_internship_status', $request->input('eighthSemInternshipStatus')),
            'internship_mode' => strtolower((string) $request->input('internship_mode', $request->input('internshipMode', ''))),
            'company_id' => $request->input('company_id', $request->input('companyId')),
            'faculty_id' => $request->input('faculty_id', $request->input('facultyId')),
            'course_name' => $request->input('course_name', $request->input('courseName')),
            'company_name' => $request->input('company_name', $request->input('companyName')),
            'company_website' => $request->input('company_website', $request->input('companyWebsite')),
            'company_linkedin' => $request->input('company_linkedin', $request->input('companyLinkedin')),
            'location' => $request->input('location'),
            'company_address' => $request->input('company_address', $request->input('companyAddress')),
            'industry_guide_name' => $request->input('industry_guide_name', $request->input('industryGuideName')),
            'industry_guide_designation' => $request->input('industry_guide_designation', $request->input('industryGuideDesignation')),
            'industry_guide_mobile' => $request->input('industry_guide_mobile', $request->input('industryGuideMobile')),
            'industry_guide_email' => $request->input('industry_guide_email', $request->input('industryGuideEmail')),
            'hr_name' => $request->input('hr_name', $request->input('hrName')),
            'hr_contact' => $request->input('hr_contact', $request->input('hrContact')),
            'hr_email' => $request->input('hr_email', $request->input('hrEmail')),
            'role_title' => $request->input('role_title', $request->input('roleTitle')),
            'project_title' => $request->input('project_title', $request->input('projectTitle')),
            'project_category' => $request->input('project_category', $request->input('projectCategory')),
            'technology_stack' => $request->input('technology_stack', $request->input('technologyStack')),
            'duration' => $request->input('duration'),
            'start_date' => $request->input('start_date', $request->input('startDate')),
            'end_date' => $request->input('end_date', $request->input('endDate')),
            'is_stipend_based' => $normalizedIsStipendBased,
            'stipend' => $request->input('stipend'),
            'package_ctc' => $request->input('package_ctc', $request->input('packageCtc')),
            'offer_letter_ref' => $request->input('offer_letter_ref', $request->input('offerLetterRef')),
            'offer_letter' => $request->file('offer_letter') ?? $request->file('offerLetter'),
            'description' => $request->input('description'),
        ];

        $isInhouse = $normalized['internship_type'] === InternshipRequest::TYPE_INHOUSE;
        $isPlaced = $normalized['internship_type'] === InternshipRequest::TYPE_PLACED;

        $rules = [
            'internship_type' => [
                'required',
                Rule::in([
                    InternshipRequest::TYPE_ONLY_INTERNSHIP,
                    InternshipRequest::TYPE_PLACED,
                    InternshipRequest::TYPE_INHOUSE,
                ]),
            ],
            'role_title' => ['required', 'string', 'max:180'],
            'project_title' => ['nullable', 'string', 'max:255'],
            'duration' => ['required', 'string', 'max:60'],
            'start_date' => ['required', 'date'],
            'end_date' => ['required', 'date', 'after_or_equal:start_date'],
            'description' => ['required', 'string', 'max:5000'],
        ];

        if ($isInhouse) {
            $rules['faculty_id'] = ['required', 'integer', 'exists:users,id'];
            $rules['course_name'] = ['required', 'string', 'max:180'];
        } else {
            $rules['counsellor_name'] = ['required', 'string', 'max:180'];
            $rules['counsellor_email'] = ['required', 'email', 'max:255'];
            $rules['placement_status'] = ['required', 'string', 'max:120'];
            $rules['eighth_sem_internship_status'] = ['required', 'string', 'max:120'];
            $rules['internship_mode'] = ['required', Rule::in(['online', 'offline', 'hybrid'])];
            $rules['project_category'] = ['required', 'string', 'max:150'];
            $rules['technology_stack'] = ['required', 'string', 'max:500'];
            $rules['company_id'] = ['nullable', 'integer', 'exists:companies,id'];
            $rules['company_name'] = ['required', 'string', 'max:180'];
            $rules['company_website'] = ['required', 'url:http,https', 'max:255'];
            $rules['company_linkedin'] = [
                'required',
                'url:http,https',
                'max:255',
                function (string $attribute, mixed $value, \Closure $fail) {
                    $host = strtolower((string) parse_url((string) $value, PHP_URL_HOST));
                    if (! str_contains($host, 'linkedin.com')) {
                        $fail('The company LinkedIn URL must be a valid linkedin.com link.');
                    }
                },
            ];
            $rules['location'] = ['required', 'string', 'max:180'];
            $rules['company_address'] = ['required', 'string', 'max:1000'];
            $rules['industry_guide_name'] = ['required', 'string', 'max:180'];
            $rules['industry_guide_designation'] = ['nullable', 'string', 'max:150'];
            $rules['industry_guide_mobile'] = ['nullable', 'string', 'max:40'];
            $rules['industry_guide_email'] = ['nullable', 'email', 'max:255'];
            $rules['hr_name'] = ['required', 'string', 'max:180'];
            $rules['hr_contact'] = ['nullable', 'string', 'max:40'];
            $rules['hr_email'] = ['nullable', 'email', 'max:255'];
            $rules['is_stipend_based'] = ['required', 'boolean'];
            $rules['stipend'] = [
                $normalized['is_stipend_based'] === true ? 'required' : 'nullable',
                'string',
                'max:100',
                function (string $attribute, mixed $value, \Closure $fail) {
                    $trimmed = trim((string) $value);
                    if ($trimmed !== '' && preg_match('/^-\s*\d+/', $trimmed)) {
                        $fail('Stipend cannot be a negative amount.');
                    }
                },
            ];
            $rules['package_ctc'] = [
                $isPlaced ? 'required' : 'nullable',
                'string',
                'max:100',
                function (string $attribute, mixed $value, \Closure $fail) {
                    $trimmed = trim((string) $value);
                    if ($trimmed !== '' && preg_match('/^-\s*\d+/', $trimmed)) {
                        $fail('Package / CTC cannot be a negative amount.');
                    }
                },
            ];
            $hasUploadedFile = $normalized['offer_letter'] !== null;
            $rules['offer_letter'] = [
                $hasUploadedFile || empty($normalized['offer_letter_ref']) ? 'required' : 'nullable',
                'file',
                'mimes:pdf',
                'max:5120',
                function (string $attribute, mixed $value, \Closure $fail) {
                    if ($value && method_exists($value, 'getSize') && (int) $value->getSize() < 1) {
                        $fail('The uploaded offer letter PDF cannot be empty.');
                    }
                },
            ];
            $rules['offer_letter_ref'] = ['nullable', 'string', 'max:255'];
        }

        $validated = validator($normalized, $rules)->validate();

        $faculty = null;
        if ($isInhouse) {
            $faculty = User::where('id', $validated['faculty_id'])
                ->where('role', User::ROLE_GUIDE)
                ->first();

            if (! $faculty) {
                return response()->json([
                    'message' => 'Selected faculty mentor must be a valid faculty guide.',
                    'errors' => ['faculty_id' => ['Selected faculty mentor must be a valid faculty guide.']],
                ], 422);
            }
        }

        $user = $request->user();

        if ($isInhouse) {
            $duplicateExists = InternshipRequest::where('student_id', $user->id)
                ->where('internship_type', InternshipRequest::TYPE_INHOUSE)
                ->whereIn('status', [InternshipRequest::STATUS_PENDING, InternshipRequest::STATUS_APPROVED])
                ->where('faculty_id', $faculty->id)
                ->whereRaw('LOWER(course_name) = ?', [strtolower(trim($validated['course_name']))])
                ->whereDate('start_date', $validated['start_date'])
                ->exists();
        } else {
            $duplicateExists = InternshipRequest::where('student_id', $user->id)
                ->whereIn('status', [InternshipRequest::STATUS_PENDING, InternshipRequest::STATUS_APPROVED])
                ->whereRaw('LOWER(company_name) = ?', [strtolower(trim($validated['company_name']))])
                ->whereRaw('LOWER(role_title) = ?', [strtolower(trim($validated['role_title']))])
                ->whereDate('start_date', $validated['start_date'])
                ->exists();
        }

        if ($duplicateExists) {
            return response()->json([
                'message' => $isInhouse
                    ? 'You already have an active in-house internship request for this faculty, course, and start date.'
                    : 'You already have an active internship request for this company, role, and start date.',
            ], 422);
        }

        $internshipRequest = DB::transaction(function () use ($user, $validated, $isInhouse, $isPlaced, $faculty) {
            // Do NOT create new Company records for pending requests; only link if an existing canonical company matches
            $company = null;
            if (! $isInhouse && ! empty($validated['company_id'])) {
                $selected = \App\Models\Company::find((int) $validated['company_id']);
                $company = $selected?->canonical_company_id
                    ? ($selected->canonicalCompany ?? $selected)
                    : $selected;
            }

            $offerMeta = [
                'offer_letter_name' => null,
                'offer_letter_path' => null,
                'offer_letter_size' => null,
            ];
            if (! $isInhouse && ! empty($validated['offer_letter'])) {
                $offerMeta = $this->storageService->storeOfferLetter($validated['offer_letter'], $user);
            }

            $offerRef = $isInhouse
                ? null
                : ($offerMeta['offer_letter_name'] ?: trim((string) ($validated['offer_letter_ref'] ?? 'OfferLetter.pdf')));

            $created = InternshipRequest::create([
                'student_id' => $user->id,
                'internship_type' => $validated['internship_type'],
                'counsellor_name' => $isInhouse ? null : trim($validated['counsellor_name']),
                'counsellor_email' => $isInhouse ? null : strtolower(trim($validated['counsellor_email'])),
                'placement_status' => $isInhouse ? null : trim($validated['placement_status']),
                'eighth_sem_internship_status' => $isInhouse ? null : trim($validated['eighth_sem_internship_status']),
                'internship_mode' => $isInhouse ? null : $validated['internship_mode'],
                'company_id' => $company?->id,
                'faculty_id' => $isInhouse ? $faculty->id : null,
                'course_name' => $isInhouse ? trim($validated['course_name']) : null,
                'company_name' => $isInhouse ? null : ($company?->name ?? trim($validated['company_name'])),
                'company_website' => $isInhouse ? null : trim($validated['company_website']),
                'company_linkedin' => $isInhouse ? null : trim($validated['company_linkedin']),
                'location' => $isInhouse ? 'College Campus' : trim($validated['location']),
                'company_address' => $isInhouse ? null : trim($validated['company_address']),
                'industry_guide_name' => $isInhouse ? null : trim($validated['industry_guide_name']),
                'industry_guide_designation' => ! $isInhouse && ! empty($validated['industry_guide_designation']) ? trim($validated['industry_guide_designation']) : null,
                'industry_guide_mobile' => ! $isInhouse && ! empty($validated['industry_guide_mobile']) ? trim($validated['industry_guide_mobile']) : null,
                'industry_guide_email' => ! $isInhouse && ! empty($validated['industry_guide_email']) ? strtolower(trim($validated['industry_guide_email'])) : null,
                'hr_name' => $isInhouse ? null : trim($validated['hr_name']),
                'hr_contact' => ! $isInhouse && ! empty($validated['hr_contact']) ? trim($validated['hr_contact']) : null,
                'hr_email' => ! $isInhouse && ! empty($validated['hr_email']) ? strtolower(trim($validated['hr_email'])) : null,
                'role_title' => trim($validated['role_title']),
                'project_title' => ! empty($validated['project_title']) ? trim($validated['project_title']) : null,
                'project_category' => $isInhouse ? null : trim($validated['project_category']),
                'technology_stack' => $isInhouse ? null : trim($validated['technology_stack']),
                'duration' => trim($validated['duration']),
                'start_date' => $validated['start_date'],
                'end_date' => $validated['end_date'],
                'is_stipend_based' => $isInhouse ? null : (bool) $validated['is_stipend_based'],
                'stipend' => ! $isInhouse && $validated['is_stipend_based'] && ! empty($validated['stipend']) ? trim($validated['stipend']) : null,
                'package_ctc' => $isPlaced && ! empty($validated['package_ctc']) ? trim($validated['package_ctc']) : null,
                'offer_letter_ref' => $offerRef,
                'offer_letter_name' => $offerMeta['offer_letter_name'],
                'offer_letter_path' => $offerMeta['offer_letter_path'],
                'offer_letter_size' => $offerMeta['offer_letter_size'],
                'description' => trim($validated['description']),
                'status' => InternshipRequest::STATUS_PENDING,
                'admin_remarks' => null,
                'submitted_at' => now(),
            ]);

            $notifMessage = match ($created->internship_type) {
                InternshipRequest::TYPE_INHOUSE => "{$user->name} submitted an in-house internship request ({$created->course_name}) under {$faculty->name}.",
                InternshipRequest::TYPE_PLACED => "{$user->name} submitted a placed internship request for {$created->company_name} ({$created->package_ctc}).",
                default => "{$user->name} submitted an internship request for {$created->company_name}.",
            };

            $admins = User::where('role', User::ROLE_ADMIN)->get();
            foreach ($admins as $admin) {
                Notification::create([
                    'user_id' => $admin->id,
                    'title' => 'New Internship Request',
                    'message' => $notifMessage,
                ]);
            }

            $logTarget = $created->company_name ?: "In-House ({$created->course_name})";
            ActivityLog::record($user->id, 'request_submitted', "Submitted {$created->internship_type} request #{$created->id} for {$logTarget}.");

            return $created;
        });

        return response()->json([
            'request' => $internshipRequest->toFrontendArray(),
        ], 201);
    }

    private function buildDashboardSummary(
        Collection $requests,
        ?Project $project,
        ?StudentProject $studentProject,
        Collection $tasks,
        Collection $submissions,
        Collection $attendances
    ): array {
        $totalAttendance = $attendances->count();
        $onlineAttendance = $attendances->where('attendance_type', AssessmentAttendance::TYPE_ONLINE)->count();
        $offlineAttendance = $attendances->where('attendance_type', AssessmentAttendance::TYPE_OFFLINE)->count();
        $absentAttendance = $attendances->where('attendance_type', AssessmentAttendance::TYPE_ABSENT)->count();
        $presentAttendance = $onlineAttendance + $offlineAttendance;
        $attendancePct = $totalAttendance > 0
            ? (int) round(($presentAttendance / $totalAttendance) * 100)
            : 0;

        $minRequired = (int) config('internship.min_weekly_reports', 5);
        $submittedWeeks = $submissions->pluck('week_number')->unique();
        $submittedCount = $submittedWeeks->count();

        // Count latest submission status per week
        $latestByWeek = $submissions
            ->sortByDesc('id')
            ->groupBy('week_number')
            ->map->first();

        $reviewedCount = $latestByWeek->filter(fn (Submission $s) => $s->status === Submission::STATUS_EVALUATED)->count();
        $pendingReviewCount = $latestByWeek->filter(fn (Submission $s) => in_array($s->status, [Submission::STATUS_SUBMITTED, Submission::STATUS_REVISION_REQUIRED], true))->count();
        $revisionRequiredCount = $latestByWeek->filter(fn (Submission $s) => $s->status === Submission::STATUS_REVISION_REQUIRED)->count();
        $remainingRequired = max(0, $minRequired - $submittedCount);
        $progressPct = $minRequired > 0 ? min(100, (int) round(($submittedCount / $minRequired) * 100)) : 100;

        $latestReq = $requests->first();
        $startDate = $studentProject?->start_date
            ?? $project?->internshipRequest?->start_date
            ?? $latestReq?->start_date;
        $endDate = $studentProject?->end_date
            ?? $project?->internshipRequest?->end_date
            ?? $latestReq?->end_date;

        $today = Carbon::today();
        $currentWeekNumber = 1;
        if ($startDate) {
            $daysElapsed = max(0, $startDate->copy()->startOfDay()->diffInDays($today, false));
            $currentWeekNumber = max(1, (int) floor($daysElapsed / 7) + 1);
            if ($endDate) {
                $totalWeeks = max(1, (int) ceil($startDate->diffInDays($endDate) / 7));
                $currentWeekNumber = min($currentWeekNumber, $totalWeeks);
            }
        }

        // Map tasks with resolved status
        $tasksWithStatus = $tasks->map(function (WeeklyTask $task) use ($latestByWeek) {
            /** @var Submission|null $latestSub */
            $latestSub = $latestByWeek->get($task->week_number);
            $status = match ($latestSub?->status) {
                Submission::STATUS_EVALUATED => 'reviewed',
                Submission::STATUS_REVISION_REQUIRED => 'revision_required',
                Submission::STATUS_SUBMITTED => 'submitted',
                default => 'not_started',
            };

            return [
                'taskId' => $task->id,
                'weekNumber' => (int) $task->week_number,
                'title' => $task->title,
                'description' => $task->description,
                'dueDate' => $task->due_date?->format('Y-m-d') ?? '',
                'assignedDate' => $task->assigned_date?->format('Y-m-d'),
                'status' => $status,
            ];
        })->values();

        // Pick active current week task (prioritize task matching currentWeekNumber, or first unsubmitted/revision task)
        $currentTask = $tasksWithStatus->firstWhere('weekNumber', $currentWeekNumber)
            ?? $tasksWithStatus->first(fn (array $t) => in_array($t['status'], ['not_started', 'revision_required'], true))
            ?? $tasksWithStatus->last();

        $weekStart = $startDate ? $startDate->copy()->addWeeks(max(0, ($currentTask['weekNumber'] ?? $currentWeekNumber) - 1)) : null;
        $weekEnd = $weekStart ? $weekStart->copy()->addDays(6) : null;

        $currentWeek = $currentTask ? [
            'weekNumber' => $currentTask['weekNumber'],
            'weekStartDate' => $weekStart?->format('Y-m-d') ?? $currentTask['assignedDate'] ?? '',
            'weekEndDate' => $weekEnd?->format('Y-m-d') ?? $currentTask['dueDate'] ?? '',
            'taskId' => $currentTask['taskId'],
            'taskTitle' => $currentTask['title'],
            'taskDescription' => $currentTask['description'],
            'dueDate' => $currentTask['dueDate'],
            'status' => $currentTask['status'],
        ] : null;

        $upcomingSubmissions = $tasksWithStatus
            ->filter(function (array $t) use ($currentWeek) {
                if ($currentWeek && $t['weekNumber'] === $currentWeek['weekNumber']) {
                    return false;
                }
                return in_array($t['status'], ['not_started', 'revision_required'], true);
            })
            ->take(2)
            ->values()
            ->all();

        // Dynamic Alerts
        $alerts = [];
        if ($revisionRequiredCount > 0) {
            $alerts[] = [
                'level' => 'critical',
                'title' => 'Revision Requested by Faculty Guide',
                'message' => "You have {$revisionRequiredCount} weekly report(s) marked as Revision Required. Please upload a revised report.",
            ];
        }

        if ($project && $remainingRequired > 0) {
            $daysRemaining = $endDate ? (int) $today->diffInDays($endDate->copy()->startOfDay(), false) : null;
            $weeksRemaining = $daysRemaining !== null ? max(0, (int) ceil($daysRemaining / 7)) : null;

            if ($daysRemaining !== null && $daysRemaining <= 14) {
                $timeText = $daysRemaining >= 0
                    ? "only {$daysRemaining} day(s) remaining before your internship ends"
                    : 'your internship end date has passed';
                $alerts[] = [
                    'level' => 'critical',
                    'title' => 'Internship Nearing Completion — Reports Incomplete',
                    'message' => "Warning: You have {$timeText} and still need {$remainingRequired} more weekly report(s) to meet the minimum requirement of {$minRequired}.",
                ];
            } elseif ($weeksRemaining !== null && $weeksRemaining > 0 && $remainingRequired >= $weeksRemaining) {
                $alerts[] = [
                    'level' => 'critical',
                    'title' => 'Weekly Submission Schedule Critical',
                    'message' => "Important: You have {$weeksRemaining} week(s) remaining and must submit {$remainingRequired} more weekly report(s). Make sure to submit every week to complete your internship requirements.",
                ];
            } else {
                $alerts[] = [
                    'level' => 'warning',
                    'title' => 'Submission Reminder',
                    'message' => "Submission Reminder: Only {$remainingRequired} weekly report(s) remain to complete your minimum {$minRequired}-week submission requirement.",
                ];
            }
        }

        return [
            'attendance' => [
                'total' => $totalAttendance,
                'present' => $presentAttendance,
                'absent' => $absentAttendance,
                'online' => $onlineAttendance,
                'offline' => $offlineAttendance,
                'percentage' => $attendancePct,
            ],
            'reports' => [
                'minimumRequired' => $minRequired,
                'submittedCount' => $submittedCount,
                'reviewedCount' => $reviewedCount,
                'pendingReviewCount' => $pendingReviewCount,
                'revisionRequiredCount' => $revisionRequiredCount,
                'remainingRequired' => $remainingRequired,
                'progressPct' => $progressPct,
            ],
            'currentWeek' => $currentWeek,
            'upcomingSubmissions' => $upcomingSubmissions,
            'alerts' => $alerts,
        ];
    }
}
