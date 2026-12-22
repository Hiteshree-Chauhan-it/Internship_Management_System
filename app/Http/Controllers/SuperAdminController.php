<?php

namespace App\Http\Controllers;

use App\Models\AssessmentAttendance;
use App\Models\Company;
use App\Models\InternshipRequest;
use App\Models\Project;
use App\Models\StudentProfile;
use App\Models\StudentProject;
use App\Models\Submission;
use App\Models\Technology;
use App\Models\User;
use App\Models\WeeklyTask;
use App\Services\SimplePdfExporter;
use App\Services\SimpleXlsxExporter;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

class SuperAdminController extends Controller
{
    public function dashboard(): JsonResponse
    {
        return response()->json($this->buildMonitoringPayload());
    }

    public function allocations(): JsonResponse
    {
        return response()->json($this->buildOverviewPayload());
    }

    public function filterOptions(): JsonResponse
    {
        $companies = Company::orderBy('name')->get()->map(function (Company $c) {
            $studentCount = StudentProject::whereHas('project', fn (Builder $q) => $q->where('company_id', $c->id))
                ->distinct('student_id')
                ->count('student_id');

            return [
                'id' => $c->id,
                'name' => $c->name,
                'location' => $c->location,
                'industry' => $c->industry,
                'studentCount' => $studentCount,
            ];
        })->values();

        $guides = User::with('guideProfile')
            ->where('role', User::ROLE_GUIDE)
            ->orderBy('name')
            ->get()
            ->map(function (User $g) {
                $allocatedCount = StudentProject::where('guide_id', $g->id)->distinct('student_id')->count('student_id');
                if ($allocatedCount === 0) {
                    $allocatedCount = Project::where('guide_id', $g->id)->distinct('student_id')->count('student_id');
                }

                return [
                    'id' => $g->id,
                    'name' => $g->name,
                    'designation' => $g->guideProfile?->designation ?? 'Faculty Guide',
                    'specialization' => $g->guideProfile?->specialization ?? '',
                    'maxProjects' => (int) ($g->guideProfile?->max_projects ?? 5),
                    'allocatedCount' => $allocatedCount,
                ];
            })
            ->values();

        $technologies = Technology::withCount('projects')
            ->orderBy('name')
            ->get()
            ->map(fn (Technology $t) => [
                'id' => $t->id,
                'name' => $t->name,
                'projectsCount' => $t->projects_count,
            ])
            ->values();

        $projects = Project::orderBy('project_code')
            ->get(['id', 'project_code', 'title', 'status'])
            ->map(fn (Project $p) => [
                'id' => $p->project_code,
                'numericId' => $p->id,
                'title' => $p->title,
                'status' => $p->status,
            ])
            ->values();

        $batches = StudentProfile::distinct()->pluck('batch')->filter()->sort()->values();
        $semesters = StudentProfile::distinct()->pluck('semester')->filter()->sort()->values();
        $divisions = StudentProfile::distinct()->pluck('division')->filter()->sort()->values();
        $locations = Company::distinct()->pluck('location')
            ->merge(InternshipRequest::distinct()->pluck('location'))
            ->filter()
            ->unique()
            ->sort()
            ->values();

        return response()->json([
            'companies' => $companies,
            'guides' => $guides,
            'technologies' => $technologies,
            'projects' => $projects,
            'batches' => $batches,
            'semesters' => $semesters,
            'divisions' => $divisions,
            'locations' => $locations,
        ]);
    }

    public function students(Request $request): JsonResponse
    {
        $perPage = max(5, min(100, (int) $request->query('per_page', 15)));
        $sortBy = (string) $request->query('sort_by', 'roll_no');
        $sortDir = strtolower((string) $request->query('sort_dir', 'asc')) === 'desc' ? 'desc' : 'asc';

        $query = $this->buildFilteredStudentQuery($request);
        $this->applySorting($query, $sortBy, $sortDir);

        $paginator = $query->paginate($perPage);

        $records = collect($paginator->items())
            ->map(fn (User $student) => $this->transformStudentRecord($student))
            ->values();

        return response()->json([
            'data' => $records,
            'meta' => [
                'total' => $paginator->total(),
                'perPage' => $paginator->perPage(),
                'currentPage' => $paginator->currentPage(),
                'lastPage' => $paginator->lastPage(),
            ],
        ]);
    }

    public function studentDetail(User $student): JsonResponse
    {
        if ($student->role !== User::ROLE_STUDENT) {
            return response()->json(['message' => 'Student not found.'], 404);
        }

        $student->load([
            'studentProfile',
            'internshipRequests.company',
            'internshipRequests.project',
            'studentAssignments.project.company',
            'studentAssignments.project.guide',
            'studentAssignments.project.technologies',
            'studentAssignments.project.studentProjects.student.studentProfile',
            'submissions.evaluation',
            'assessmentAttendances.project',
            'assessmentAttendances.guide',
        ]);

        $record = $this->transformStudentRecord($student);
        $assignment = $student->studentAssignments->sortByDesc('id')->first();

        return response()->json([
            'student' => $record,
            'requests' => $student->internshipRequests->map->toFrontendArray()->values(),
            'project' => $assignment?->project?->toFrontendArray(),
            'submissions' => $student->submissions->sortByDesc('week_number')->map->toFrontendArray()->values(),
            'attendances' => $student->assessmentAttendances->sortBy('week_number')->map->toFrontendArray()->values(),
        ]);
    }

    public function exportFiltered(
        Request $request,
        SimpleXlsxExporter $xlsxExporter,
        SimplePdfExporter $pdfExporter
    ): StreamedResponse|BinaryFileResponse {
        $format = strtolower((string) $request->query('format', 'csv'));
        $sortBy = (string) $request->query('sort_by', 'roll_no');
        $sortDir = strtolower((string) $request->query('sort_dir', 'asc')) === 'desc' ? 'desc' : 'asc';

        $query = $this->buildFilteredStudentQuery($request);
        $this->applySorting($query, $sortBy, $sortDir);

        $students = $query->get()->map(fn (User $s) => $this->transformStudentRecord($s))->values();

        $headers = [
            'Student ID',
            'Student Name',
            'Email',
            'Batch',
            'Semester',
            'Division',
            'Company',
            'Placement Status',
            'Project ID',
            'Project Name',
            'Technology Stack',
            'Internal Guide',
            'Internship Mode',
            'Start Date',
            'End Date',
        ];

        $rows = $students->map(fn (array $r) => [
            $r['rollNo'],
            $r['studentName'],
            $r['email'],
            $r['batch'],
            $r['semester'],
            $r['division'],
            $r['companyName'] ?: '-',
            $r['placementStatusLabel'],
            $r['projectId'] ?: '-',
            $r['projectTitle'] ?: '-',
            ! empty($r['technologies']) ? implode(', ', $r['technologies']) : '-',
            $r['guideName'] ?: 'Unallocated',
            $r['workMode'] ? strtoupper($r['workMode']) : '-',
            $r['startDate'] ?: '-',
            $r['endDate'] ?: '-',
        ])->all();

        if ($format === 'xlsx') {
            $path = $xlsxExporter->createTempXlsx($headers, $rows);

            return response()->download($path, 'it_allocation_report.xlsx', [
                'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            ])->deleteFileAfterSend(true);
        }

        if ($format === 'pdf') {
            $generatedAt = now()->format('Y-m-d H:i');
            $subtitle = "Department: Information Technology   |   Records: {$students->count()}   |   Generated: {$generatedAt}";
            $path = $pdfExporter->createTempPdf(
                'Information Technology - Internship Allocation Report',
                $subtitle,
                $headers,
                $rows
            );

            return response()->download($path, 'it_allocation_report.pdf', [
                'Content-Type' => 'application/pdf',
            ])->deleteFileAfterSend(true);
        }

        return response()->streamDownload(function () use ($headers, $rows) {
            $handle = fopen('php://output', 'w');
            fputcsv($handle, $headers);
            foreach ($rows as $row) {
                fputcsv($handle, $row);
            }
            fclose($handle);
        }, 'it_allocation_report.csv', [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    public function export(Request $request): StreamedResponse
    {
        $search = strtolower(trim((string) $request->query('search', '')));

        $projects = Project::with(['student.studentProfile', 'guide', 'company', 'internshipRequest'])
            ->orderBy('project_code')
            ->get()
            ->map->toFrontendArray()
            ->filter(function (array $project) use ($search) {
                return $search === ''
                    || str_contains(strtolower($project['id']), $search)
                    || str_contains(strtolower($project['studentName']), $search)
                    || str_contains(strtolower($project['guideName']), $search)
                    || str_contains(strtolower($project['companyName']), $search);
            })
            ->values();

        return response()->streamDownload(function () use ($projects) {
            $handle = fopen('php://output', 'w');
            fputcsv($handle, [
                'Project ID',
                'Title',
                'Student',
                'Roll No',
                'Company',
                'Guide',
                'Allocated Date',
                'Status',
            ]);

            foreach ($projects as $project) {
                fputcsv($handle, [
                    $project['id'],
                    $project['title'],
                    $project['studentName'],
                    $project['rollNo'],
                    $project['companyName'],
                    $project['guideName'],
                    $project['allocatedAt'],
                    $project['status'],
                ]);
            }

            fclose($handle);
        }, 'allocation_report.csv', [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    private function buildMonitoringPayload(): array
    {
        $students = User::with([
            'studentProfile',
            'internshipRequests.company',
            'studentAssignments.project.company',
            'studentAssignments.project.guide',
            'studentAssignments.weeklyTasks',
            'submissions.evaluation',
            'assessmentAttendances',
        ])
            ->where('role', User::ROLE_STUDENT)
            ->orderBy('name')
            ->get();

        $totalStudents = $students->count();
        $placedStudents = $students->filter(function (User $s) {
            return $s->studentAssignments->isNotEmpty()
                || $s->internshipRequests->contains('status', InternshipRequest::STATUS_APPROVED);
        })->count();
        $notPlacedStudents = max(0, $totalStudents - $placedStudents);
        $ongoingInternships = StudentProject::where('status', StudentProject::STATUS_ACTIVE)->count();
        $totalCompanies = Company::count();

        // Attendance Overview (real database records)
        $allAttendances = AssessmentAttendance::orderBy('week_number')->get();
        $attTotal = $allAttendances->count();
        $attOnline = $allAttendances->where('attendance_type', AssessmentAttendance::TYPE_ONLINE)->count();
        $attOffline = $allAttendances->where('attendance_type', AssessmentAttendance::TYPE_OFFLINE)->count();
        $attAbsent = $allAttendances->where('attendance_type', AssessmentAttendance::TYPE_ABSENT)->count();
        $presentCount = $attOnline + $attOffline;
        $attendanceRate = $attTotal > 0 ? round(($presentCount / $attTotal) * 100, 1) : 0;

        $weekBreakdown = $allAttendances->groupBy('week_number')->map(function ($group, $week) {
            return [
                'weekNumber' => (int) $week,
                'total' => $group->count(),
                'online' => $group->where('attendance_type', AssessmentAttendance::TYPE_ONLINE)->count(),
                'offline' => $group->where('attendance_type', AssessmentAttendance::TYPE_OFFLINE)->count(),
                'absent' => $group->where('attendance_type', AssessmentAttendance::TYPE_ABSENT)->count(),
            ];
        })->sortBy('weekNumber')->values();

        // Global fallback tasks when student-specific tasks are not yet created
        $globalTasks = WeeklyTask::whereNull('student_project_id')
            ->whereNull('project_id')
            ->orderBy('week_number')
            ->get();

        $minRequiredWeeks = (int) config('internship.min_weekly_reports', 5);
        $missingReports = [];
        $requiringAttention = [];

        foreach ($students as $student) {
            $assignment = $student->studentAssignments->sortByDesc('id')->first();
            $project = $assignment?->project;
            $latestRequest = $student->internshipRequests->sortByDesc('id')->first();
            $rollNo = $student->studentProfile?->roll_no ?? '—';

            $submittedWeeks = $student->submissions->pluck('week_number')->map(fn ($w) => (int) $w)->unique()->values()->all();
            $lastSubmission = $student->submissions->sortByDesc('submitted_at')->first();
            $lastSubmittedDate = $lastSubmission?->submitted_at?->format('Y-m-d') ?? null;

            $reasons = [];

            // Check missing weekly reports for active/allocated students
            if ($assignment && $project) {
                $assignedTasks = $assignment->weeklyTasks->isNotEmpty()
                    ? $assignment->weeklyTasks
                    : $globalTasks;

                $dueTasks = $assignedTasks->filter(fn (WeeklyTask $t) => $t->due_date && $t->due_date->lte(now()));
                $missingWeekNums = $dueTasks
                    ->pluck('week_number')
                    ->map(fn ($w) => (int) $w)
                    ->reject(fn (int $w) => in_array($w, $submittedWeeks, true))
                    ->values()
                    ->all();

                // Also flag if fewer than minimum 5 weeks submitted and no due tasks matched
                if (empty($missingWeekNums) && count($submittedWeeks) < $minRequiredWeeks) {
                    $nextExpected = 1;
                    while (in_array($nextExpected, $submittedWeeks, true)) {
                        $nextExpected++;
                    }
                    $missingWeekNums[] = $nextExpected;
                }

                if (! empty($missingWeekNums)) {
                    $missingLabel = implode(', ', array_map(fn ($w) => "Week {$w}", $missingWeekNums));
                    $companyName = $project->company?->name ?? $latestRequest?->company_name ?? '—';
                    $guideName = $assignment->guide?->name ?? $project->guide?->name ?? 'Unallocated';

                    $missingReports[] = [
                        'id' => $student->id,
                        'rollNo' => $rollNo,
                        'studentName' => $student->name,
                        'companyName' => $companyName,
                        'projectId' => $project->project_code,
                        'guideName' => $guideName,
                        'missingWeeks' => $missingLabel,
                        'submittedCount' => count($submittedWeeks),
                        'minRequiredWeeks' => $minRequiredWeeks,
                        'lastSubmissionDate' => $lastSubmittedDate ?? 'Never',
                        'status' => count($submittedWeeks) === 0 ? 'Not Started' : 'Delayed / Pending',
                    ];

                    $reasons[] = "Missing weekly report ({$missingLabel})";
                }

                // Check revision required submissions
                $revisions = $student->submissions->where('status', Submission::STATUS_REVISION_REQUIRED);
                if ($revisions->isNotEmpty()) {
                    $revWeeks = $revisions->pluck('week_number')->unique()->map(fn ($w) => "Week {$w}")->implode(', ');
                    $reasons[] = "Revision required ({$revWeeks})";
                }

                // Check attendance gaps or absences
                $absentAttendances = $student->assessmentAttendances->where('attendance_type', AssessmentAttendance::TYPE_ABSENT);
                if ($absentAttendances->isNotEmpty()) {
                    $absWeeks = $absentAttendances->pluck('week_number')->unique()->map(fn ($w) => "Week {$w}")->implode(', ');
                    $reasons[] = "Marked Absent in assessment ({$absWeeks})";
                }

                $recordedWeeks = $student->assessmentAttendances->pluck('week_number')->map(fn ($w) => (int) $w)->unique()->all();
                $unrecordedSubmissions = array_diff($submittedWeeks, $recordedWeeks);
                if (! empty($unrecordedSubmissions)) {
                    $reasons[] = 'Pending assessment attendance record';
                }
            } else {
                // Unplaced or pending/rejected request
                if ($latestRequest && $latestRequest->status === InternshipRequest::STATUS_REJECTED) {
                    $reasons[] = 'Internship request rejected (needs resubmission)';
                } elseif ($latestRequest && $latestRequest->status === InternshipRequest::STATUS_PENDING) {
                    $reasons[] = 'Internship request pending verification';
                } else {
                    $reasons[] = 'Not placed / No internship request submitted';
                }
            }

            if (! empty($reasons)) {
                $requiringAttention[] = [
                    'id' => $student->id,
                    'rollNo' => $rollNo,
                    'studentName' => $student->name,
                    'email' => $student->email,
                    'companyName' => $project?->company?->name ?? $latestRequest?->company_name ?? '—',
                    'projectId' => $project?->project_code ?? '—',
                    'guideName' => $assignment?->guide?->name ?? $project?->guide?->name ?? 'Unallocated',
                    'reasons' => $reasons,
                    'severity' => count($reasons) > 1 ? 'high' : 'medium',
                ];
            }
        }

        return [
            'summary' => [
                'totalStudents' => $totalStudents,
                'placedStudents' => $placedStudents,
                'notPlacedStudents' => $notPlacedStudents,
                'ongoingInternships' => $ongoingInternships,
                'totalCompanies' => $totalCompanies,
            ],
            'attendanceOverview' => [
                'total' => $attTotal,
                'online' => $attOnline,
                'offline' => $attOffline,
                'absent' => $attAbsent,
                'presentCount' => $presentCount,
                'attendanceRate' => $attendanceRate,
                'weekBreakdown' => $weekBreakdown,
            ],
            'missingReports' => $missingReports,
            'requiringAttention' => $requiringAttention,
        ];
    }

    private function buildFilteredStudentQuery(Request $request): Builder
    {
        $query = User::query()
            ->where('users.role', User::ROLE_STUDENT)
            ->with([
                'studentProfile',
                'internshipRequests.company',
                'internshipRequests.project',
                'studentAssignments.project.company',
                'studentAssignments.project.guide',
                'studentAssignments.project.technologies',
                'studentAssignments.project.internshipRequest',
                'submissions',
                'assessmentAttendances',
            ]);

        // Global search across Student ID, Name, Email, Company, Project ID, Project Name
        if ($request->filled('search')) {
            $q = '%'.trim((string) $request->query('search')).'%';
            $query->where(function (Builder $outer) use ($q) {
                $outer->where('users.name', 'like', $q)
                    ->orWhere('users.email', 'like', $q)
                    ->orWhereHas('studentProfile', fn (Builder $sp) => $sp->where('roll_no', 'like', $q))
                    ->orWhereHas('internshipRequests', fn (Builder $ir) => $ir->where('company_name', 'like', $q))
                    ->orWhereHas('studentAssignments.project', fn (Builder $p) => $p
                        ->where('project_code', 'like', $q)
                        ->orWhere('title', 'like', $q))
                    ->orWhereHas('studentProjects', fn (Builder $p) => $p
                        ->where('project_code', 'like', $q)
                        ->orWhere('title', 'like', $q));
            });
        }

        // Group 1: Student Information
        if ($request->filled('student_id')) {
            $sid = '%'.trim((string) $request->query('student_id')).'%';
            $query->whereHas('studentProfile', fn (Builder $sp) => $sp->where('roll_no', 'like', $sid));
        }
        if ($request->filled('student_name')) {
            $query->where('users.name', 'like', '%'.trim((string) $request->query('student_name')).'%');
        }
        if ($request->filled('email')) {
            $query->where('users.email', 'like', '%'.trim((string) $request->query('email')).'%');
        }
        if ($request->filled('batch') && $request->query('batch') !== 'all') {
            $query->whereHas('studentProfile', fn (Builder $sp) => $sp->where('batch', $request->query('batch')));
        }
        if ($request->filled('semester') && $request->query('semester') !== 'all') {
            $query->whereHas('studentProfile', fn (Builder $sp) => $sp->where('semester', $request->query('semester')));
        }
        if ($request->filled('division') && $request->query('division') !== 'all') {
            $query->whereHas('studentProfile', fn (Builder $sp) => $sp->where('division', $request->query('division')));
        }

        // Group 2: Placement & Company Information
        $companyIds = $this->parseArrayParam($request->query('company_ids'));
        if (! empty($companyIds)) {
            $intIds = array_map('intval', $companyIds);
            $query->where(function (Builder $q) use ($intIds) {
                $q->whereHas('studentAssignments.project', fn (Builder $p) => $p->whereIn('company_id', $intIds))
                    ->orWhereHas('studentProjects', fn (Builder $p) => $p->whereIn('company_id', $intIds))
                    ->orWhereHas('internshipRequests', fn (Builder $ir) => $ir->whereIn('company_id', $intIds));
            });
        }
        if ($request->filled('company_name')) {
            $cname = '%'.trim((string) $request->query('company_name')).'%';
            $query->where(function (Builder $q) use ($cname) {
                $q->whereHas('internshipRequests', fn (Builder $ir) => $ir->where('company_name', 'like', $cname))
                    ->orWhereHas('studentAssignments.project.company', fn (Builder $c) => $c->where('name', 'like', $cname))
                    ->orWhereHas('studentProjects.company', fn (Builder $c) => $c->where('name', 'like', $cname));
            });
        }
        if ($request->filled('company_location') && $request->query('company_location') !== 'all') {
            $loc = '%'.trim((string) $request->query('company_location')).'%';
            $query->where(function (Builder $q) use ($loc) {
                $q->whereHas('internshipRequests', fn (Builder $ir) => $ir->where('location', 'like', $loc))
                    ->orWhereHas('studentAssignments.project.company', fn (Builder $c) => $c->where('location', 'like', $loc));
            });
        }
        if ($request->filled('placement_status') && $request->query('placement_status') !== 'all') {
            $status = strtolower((string) $request->query('placement_status'));
            match ($status) {
                'placed' => $query->where(function (Builder $q) {
                    $q->whereHas('studentAssignments')
                        ->orWhereHas('studentProjects')
                        ->orWhereHas('internshipRequests', fn (Builder $ir) => $ir->where('status', InternshipRequest::STATUS_APPROVED));
                }),
                'not_placed' => $query->whereDoesntHave('studentAssignments')
                    ->whereDoesntHave('studentProjects')
                    ->whereDoesntHave('internshipRequests', fn (Builder $ir) => $ir->where('status', InternshipRequest::STATUS_APPROVED)),
                'approved' => $query->whereHas('internshipRequests', fn (Builder $ir) => $ir->where('status', InternshipRequest::STATUS_APPROVED)),
                'pending' => $query->whereHas('internshipRequests', fn (Builder $ir) => $ir->where('status', InternshipRequest::STATUS_PENDING)),
                'rejected' => $query->whereHas('internshipRequests', fn (Builder $ir) => $ir->where('status', InternshipRequest::STATUS_REJECTED)),
                'working' => $query->where(function (Builder $q) {
                    $q->whereHas('studentAssignments', fn (Builder $sp) => $sp->where('status', StudentProject::STATUS_ACTIVE))
                        ->orWhereHas('studentProjects', fn (Builder $p) => $p->where('status', Project::STATUS_ACTIVE));
                }),
                'completed' => $query->where(function (Builder $q) {
                    $q->whereHas('studentAssignments', fn (Builder $sp) => $sp->where('status', StudentProject::STATUS_COMPLETED))
                        ->orWhereHas('studentProjects', fn (Builder $p) => $p->where('status', Project::STATUS_COMPLETED));
                }),
                default => null,
            };
        }

        // Group 3: Project & Technology Stack Information
        if ($request->filled('project_id')) {
            $pid = '%'.trim((string) $request->query('project_id')).'%';
            $query->where(function (Builder $q) use ($pid) {
                $q->whereHas('studentAssignments.project', fn (Builder $p) => $p->where('project_code', 'like', $pid))
                    ->orWhereHas('studentProjects', fn (Builder $p) => $p->where('project_code', 'like', $pid));
            });
        }
        if ($request->filled('project_name')) {
            $pname = '%'.trim((string) $request->query('project_name')).'%';
            $query->where(function (Builder $q) use ($pname) {
                $q->whereHas('studentAssignments.project', fn (Builder $p) => $p->where('title', 'like', $pname))
                    ->orWhereHas('studentProjects', fn (Builder $p) => $p->where('title', 'like', $pname));
            });
        }
        if ($request->filled('project_status') && $request->query('project_status') !== 'all') {
            $pstatus = $request->query('project_status');
            $query->where(function (Builder $q) use ($pstatus) {
                $q->whereHas('studentAssignments.project', fn (Builder $p) => $p->where('status', $pstatus))
                    ->orWhereHas('studentProjects', fn (Builder $p) => $p->where('status', $pstatus));
            });
        }
        $technologies = $this->parseArrayParam($request->query('technologies'));
        if (! empty($technologies)) {
            $techMode = strtolower((string) $request->query('tech_match', 'any'));
            if ($techMode === 'all') {
                foreach ($technologies as $techName) {
                    $query->where(function (Builder $q) use ($techName) {
                        $q->whereHas('studentAssignments.project.technologies', fn (Builder $t) => $t->where('name', $techName))
                            ->orWhereHas('studentProjects.technologies', fn (Builder $t) => $t->where('name', $techName));
                    });
                }
            } else {
                $query->where(function (Builder $q) use ($technologies) {
                    $q->whereHas('studentAssignments.project.technologies', fn (Builder $t) => $t->whereIn('name', $technologies))
                        ->orWhereHas('studentProjects.technologies', fn (Builder $t) => $t->whereIn('name', $technologies));
                });
            }
        }

        // Group 4: Internal Guide Information
        if ($request->filled('guide_id') && $request->query('guide_id') !== 'all') {
            $gid = (int) $request->query('guide_id');
            $query->where(function (Builder $q) use ($gid) {
                $q->whereHas('studentAssignments', fn (Builder $sp) => $sp->where('guide_id', $gid))
                    ->orWhereHas('studentProjects', fn (Builder $p) => $p->where('guide_id', $gid));
            });
        }
        if ($request->filled('guide_allocated') && $request->query('guide_allocated') !== 'all') {
            if ($request->query('guide_allocated') === 'allocated') {
                $query->where(function (Builder $q) {
                    $q->whereHas('studentAssignments')
                        ->orWhereHas('studentProjects');
                });
            } elseif ($request->query('guide_allocated') === 'unallocated') {
                $query->whereDoesntHave('studentAssignments')
                    ->whereDoesntHave('studentProjects');
            }
        }

        // Group 5: Internship Information (Mode, Dates, Submission, Attendance)
        if ($request->filled('work_mode') && $request->query('work_mode') !== 'all') {
            $mode = strtolower((string) $request->query('work_mode'));
            if ($mode === 'hybrid') {
                $query->where(function (Builder $q) {
                    $q->whereHas('submissions', fn (Builder $s) => $s->where('work_mode', 'hybrid'))
                        ->orWhere(function (Builder $mixed) {
                            $mixed->whereHas('submissions', fn (Builder $s) => $s->where('work_mode', 'online'))
                                ->whereHas('submissions', fn (Builder $s) => $s->where('work_mode', 'offline'));
                        });
                });
            } else {
                $query->whereHas('submissions', fn (Builder $s) => $s->where('work_mode', $mode))
                    ->whereDoesntHave('submissions', fn (Builder $s) => $s->whereNotNull('work_mode')->where('work_mode', '!=', $mode));
            }
        }
        if ($request->filled('start_date')) {
            $startDate = $request->query('start_date');
            $query->where(function (Builder $q) use ($startDate) {
                $q->whereHas('studentAssignments', fn (Builder $sp) => $sp->whereDate('start_date', '>=', $startDate))
                    ->orWhereHas('internshipRequests', fn (Builder $ir) => $ir->whereDate('start_date', '>=', $startDate));
            });
        }
        if ($request->filled('end_date')) {
            $endDate = $request->query('end_date');
            $query->where(function (Builder $q) use ($endDate) {
                $q->whereHas('studentAssignments', fn (Builder $sp) => $sp->whereDate('end_date', '<=', $endDate))
                    ->orWhereHas('internshipRequests', fn (Builder $ir) => $ir->whereDate('end_date', '<=', $endDate));
            });
        }
        if ($request->filled('submission_status') && $request->query('submission_status') !== 'all') {
            $subStatus = $request->query('submission_status');
            if ($subStatus === 'none') {
                $query->whereDoesntHave('submissions');
            } else {
                $query->whereHas('submissions', fn (Builder $s) => $s->where('status', $subStatus));
            }
        }
        if ($request->filled('attendance_type') && $request->query('attendance_type') !== 'all') {
            $attType = strtolower((string) $request->query('attendance_type'));
            $query->whereHas('assessmentAttendances', fn (Builder $a) => $a->where('attendance_type', $attType));
        }

        // Group 6: Additional Filters
        if ($request->boolean('has_website')) {
            $query->whereHas('internshipRequests', fn (Builder $ir) => $ir->whereNotNull('company_website')->where('company_website', '!=', ''));
        }
        if ($request->boolean('has_linkedin')) {
            $query->whereHas('internshipRequests', fn (Builder $ir) => $ir->whereNotNull('company_linkedin')->where('company_linkedin', '!=', ''));
        }

        return $query;
    }

    private function applySorting(Builder $query, string $sortBy, string $sortDir): void
    {
        switch ($sortBy) {
            case 'name':
            case 'studentName':
                $query->orderBy('users.name', $sortDir);
                break;
            case 'roll_no':
            case 'rollNo':
            default:
                $query->orderBy(
                    StudentProfile::select('roll_no')
                        ->whereColumn('student_profiles.user_id', 'users.id')
                        ->limit(1),
                    $sortDir
                );
                break;
        }
    }

    private function parseArrayParam(mixed $value): array
    {
        if (is_array($value)) {
            return array_values(array_filter(array_map('trim', $value)));
        }
        if (is_string($value) && trim($value) !== '') {
            return array_values(array_filter(array_map('trim', explode(',', $value))));
        }

        return [];
    }

    private function transformStudentRecord(User $student): array
    {
        $profile = $student->studentProfile;
        $assignment = $student->studentAssignments->sortByDesc('id')->first();
        $project = $assignment?->project;
        $latestRequest = $student->internshipRequests->sortByDesc('id')->first();

        $isPlaced = (bool) $assignment || $student->internshipRequests->contains('status', InternshipRequest::STATUS_APPROVED);
        $placementStatus = $isPlaced ? 'placed' : 'not_placed';

        $completedWeeks = $student->submissions->pluck('week_number')->unique()->count();
        $minWeeks = (int) config('internship.min_weekly_reports', 5);

        $workMode = null;
        if ($student->submissions->isNotEmpty()) {
            $modes = $student->submissions->pluck('work_mode')->filter()->unique()->values()->all();
            if (in_array('hybrid', $modes, true) || count($modes) > 1) {
                $workMode = 'hybrid';
            } elseif (! empty($modes)) {
                $workMode = $modes[0];
            }
        }

        $technologies = [];
        if ($project) {
            $technologies = $project->technologies->pluck('name')->values()->all();
            if (empty($technologies) && ! empty($project->technology_stack)) {
                $technologies = array_values(array_filter(array_map('trim', explode(',', $project->technology_stack))));
            }
        }

        return [
            'id' => $student->id,
            'rollNo' => $profile?->roll_no ?? '—',
            'studentName' => $student->name,
            'email' => $student->email,
            'batch' => $profile?->batch ?? '2026',
            'semester' => $profile?->semester ?? '',
            'division' => $profile?->division ?? 'A',
            'cgpa' => $profile?->cgpa !== null ? (string) $profile->cgpa : '—',
            'companyName' => $project?->company?->name ?? $latestRequest?->company_name ?? '',
            'companyLocation' => $project?->company?->location ?? $latestRequest?->location ?? '',
            'companyWebsite' => $latestRequest?->company_website ?? $project?->company?->website ?? '',
            'companyLinkedin' => $latestRequest?->company_linkedin ?? $project?->company?->linkedin ?? '',
            'placementStatus' => $placementStatus,
            'placementStatusLabel' => $isPlaced ? 'Placed' : 'Not Placed',
            'requestStatus' => $latestRequest?->status ?? null,
            'projectId' => $project?->project_code ?? '',
            'projectTitle' => $project?->title ?? '',
            'projectStatus' => $assignment?->status ?? $project?->status ?? '',
            'technologies' => $technologies,
            'guideId' => $assignment?->guide_id ?? $project?->guide_id,
            'guideName' => $assignment?->guide?->name ?? $project?->guide?->name ?? '',
            'workMode' => $workMode,
            'startDate' => $assignment?->start_date?->format('Y-m-d') ?? $latestRequest?->start_date?->format('Y-m-d') ?? '',
            'endDate' => $assignment?->end_date?->format('Y-m-d') ?? $latestRequest?->end_date?->format('Y-m-d') ?? '',
            'completedWeeksCount' => $completedWeeks,
            'minRequiredWeeks' => $minWeeks,
            'attendanceSummary' => [
                'online' => $student->assessmentAttendances->where('attendance_type', AssessmentAttendance::TYPE_ONLINE)->count(),
                'offline' => $student->assessmentAttendances->where('attendance_type', AssessmentAttendance::TYPE_OFFLINE)->count(),
                'absent' => $student->assessmentAttendances->where('attendance_type', AssessmentAttendance::TYPE_ABSENT)->count(),
            ],
        ];
    }

    private function buildOverviewPayload(): array
    {
        $projectsCollection = Project::with(['student.studentProfile', 'guide', 'company', 'internshipRequest', 'technologies', 'studentProjects'])
            ->orderByDesc('id')
            ->get();

        return [
            'projects' => $projectsCollection->map->toFrontendArray()->values(),
        ];
    }
}
