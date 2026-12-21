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
        return response()->json($this->buildOverviewPayload());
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
                    'department' => $g->department,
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

        $departments = User::where('role', User::ROLE_STUDENT)->distinct()->pluck('department')->filter()->sort()->values();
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
            'departments' => $departments,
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

    public function exportFiltered(Request $request, SimpleXlsxExporter $xlsxExporter): StreamedResponse|BinaryFileResponse
    {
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
            'Department',
            'Batch',
            'Semester',
            'Company',
            'Company Location',
            'Placement Status',
            'Request Status',
            'Project ID',
            'Project Name',
            'Project Status',
            'Technology Stack',
            'Internal Guide',
            'Internship Mode',
            'Start Date',
            'End Date',
            'Weeks Submitted',
        ];

        $rows = $students->map(fn (array $r) => [
            $r['rollNo'],
            $r['studentName'],
            $r['email'],
            $r['department'],
            $r['batch'],
            $r['semester'],
            $r['companyName'] ?: '—',
            $r['companyLocation'] ?: '—',
            $r['placementStatusLabel'],
            $r['requestStatus'] ?: '—',
            $r['projectId'] ?: '—',
            $r['projectTitle'] ?: '—',
            $r['projectStatus'] ?: '—',
            implode(', ', $r['technologies']),
            $r['guideName'] ?: 'Unallocated',
            $r['workMode'] ? strtoupper($r['workMode']) : '—',
            $r['startDate'] ?: '—',
            $r['endDate'] ?: '—',
            "{$r['completedWeeksCount']}/{$r['minRequiredWeeks']}",
        ])->all();

        if ($format === 'xlsx') {
            $path = $xlsxExporter->createTempXlsx($headers, $rows);

            return response()->download($path, 'internship_analytics_report.xlsx', [
                'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            ])->deleteFileAfterSend(true);
        }

        return response()->streamDownload(function () use ($headers, $rows) {
            $handle = fopen('php://output', 'w');
            fputcsv($handle, $headers);
            foreach ($rows as $row) {
                fputcsv($handle, $row);
            }
            fclose($handle);
        }, 'internship_analytics_report.csv', [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    public function export(Request $request): StreamedResponse
    {
        $department = $request->query('department', 'all');
        $search = strtolower(trim((string) $request->query('search', '')));

        $projects = Project::with(['student.studentProfile', 'guide', 'company', 'internshipRequest'])
            ->orderBy('project_code')
            ->get()
            ->map->toFrontendArray()
            ->filter(function (array $project) use ($department, $search) {
                $matchesDept = $department === 'all' || $department === '' || $project['department'] === $department;
                $matchesSearch = $search === ''
                    || str_contains(strtolower($project['id']), $search)
                    || str_contains(strtolower($project['studentName']), $search)
                    || str_contains(strtolower($project['guideName']), $search)
                    || str_contains(strtolower($project['companyName']), $search);

                return $matchesDept && $matchesSearch;
            })
            ->values();

        return response()->streamDownload(function () use ($projects) {
            $handle = fopen('php://output', 'w');
            fputcsv($handle, [
                'Project ID',
                'Title',
                'Student',
                'Roll No',
                'Department',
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
                    $project['department'],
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

        // Global search
        if ($request->filled('search')) {
            $q = '%'.trim((string) $request->query('search')).'%';
            $query->where(function (Builder $outer) use ($q) {
                $outer->where('users.name', 'like', $q)
                    ->orWhere('users.email', 'like', $q)
                    ->orWhereHas('studentProfile', fn (Builder $sp) => $sp->where('roll_no', 'like', $q))
                    ->orWhereHas('internshipRequests', fn (Builder $ir) => $ir->where('company_name', 'like', $q))
                    ->orWhereHas('studentAssignments.project', fn (Builder $p) => $p
                        ->where('project_code', 'like', $q)
                        ->orWhere('title', 'like', $q));
            });
        }

        // Student Information filters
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
        if ($request->filled('department') && $request->query('department') !== 'all') {
            $query->where('users.department', $request->query('department'));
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

        // Company-Based Filters (supports multiple companies)
        $companyIds = $this->parseArrayParam($request->query('company_ids'));
        if (! empty($companyIds)) {
            $query->where(function (Builder $q) use ($companyIds) {
                $q->whereHas('studentAssignments.project', fn (Builder $p) => $p->whereIn('company_id', $companyIds))
                    ->orWhereHas('internshipRequests', fn (Builder $ir) => $ir->whereIn('company_id', $companyIds));
            });
        }
        if ($request->filled('company_name')) {
            $cname = '%'.trim((string) $request->query('company_name')).'%';
            $query->where(function (Builder $q) use ($cname) {
                $q->whereHas('internshipRequests', fn (Builder $ir) => $ir->where('company_name', 'like', $cname))
                    ->orWhereHas('studentAssignments.project.company', fn (Builder $c) => $c->where('name', 'like', $cname));
            });
        }
        if ($request->filled('company_location') && $request->query('company_location') !== 'all') {
            $loc = '%'.trim((string) $request->query('company_location')).'%';
            $query->where(function (Builder $q) use ($loc) {
                $q->whereHas('internshipRequests', fn (Builder $ir) => $ir->where('location', 'like', $loc))
                    ->orWhereHas('studentAssignments.project.company', fn (Builder $c) => $c->where('location', 'like', $loc));
            });
        }

        // Placement / Application Status Filter
        if ($request->filled('placement_status') && $request->query('placement_status') !== 'all') {
            $status = strtolower((string) $request->query('placement_status'));
            match ($status) {
                'placed' => $query->where(function (Builder $q) {
                    $q->whereHas('studentAssignments')
                        ->orWhereHas('internshipRequests', fn (Builder $ir) => $ir->where('status', InternshipRequest::STATUS_APPROVED));
                }),
                'not_placed' => $query->whereDoesntHave('studentAssignments')
                    ->whereDoesntHave('internshipRequests', fn (Builder $ir) => $ir->where('status', InternshipRequest::STATUS_APPROVED)),
                'approved' => $query->whereHas('internshipRequests', fn (Builder $ir) => $ir->where('status', InternshipRequest::STATUS_APPROVED)),
                'pending' => $query->whereHas('internshipRequests', fn (Builder $ir) => $ir->where('status', InternshipRequest::STATUS_PENDING)),
                'rejected' => $query->whereHas('internshipRequests', fn (Builder $ir) => $ir->where('status', InternshipRequest::STATUS_REJECTED)),
                'working' => $query->whereHas('studentAssignments', fn (Builder $sp) => $sp->where('status', StudentProject::STATUS_ACTIVE)),
                'completed' => $query->whereHas('studentAssignments', fn (Builder $sp) => $sp->where('status', StudentProject::STATUS_COMPLETED)),
                default => null,
            };
        }

        // Internal Guide / Faculty Filters
        if ($request->filled('guide_id') && $request->query('guide_id') !== 'all') {
            $gid = (int) $request->query('guide_id');
            $query->whereHas('studentAssignments', fn (Builder $sp) => $sp->where('guide_id', $gid));
        }
        if ($request->filled('guide_name')) {
            $gname = '%'.trim((string) $request->query('guide_name')).'%';
            $query->whereHas('studentAssignments.guide', fn (Builder $g) => $g->where('name', 'like', $gname));
        }
        if ($request->filled('guide_allocated') && $request->query('guide_allocated') !== 'all') {
            if ($request->query('guide_allocated') === 'allocated') {
                $query->whereHas('studentAssignments');
            } elseif ($request->query('guide_allocated') === 'unallocated') {
                $query->whereDoesntHave('studentAssignments');
            }
        }

        // Technology Stack Filter (multi-select)
        $technologies = $this->parseArrayParam($request->query('technologies'));
        if (! empty($technologies)) {
            $techMode = strtolower((string) $request->query('tech_match', 'any')); // any (OR) or all (AND)
            if ($techMode === 'all') {
                foreach ($technologies as $techName) {
                    $query->whereHas('studentAssignments.project.technologies', fn (Builder $t) => $t->where('name', $techName));
                }
            } else {
                $query->whereHas('studentAssignments.project.technologies', fn (Builder $t) => $t->whereIn('name', $technologies));
            }
        }

        // Project-Based Filters
        if ($request->filled('project_id')) {
            $pid = '%'.trim((string) $request->query('project_id')).'%';
            $query->whereHas('studentAssignments.project', fn (Builder $p) => $p->where('project_code', 'like', $pid));
        }
        if ($request->filled('project_name')) {
            $pname = '%'.trim((string) $request->query('project_name')).'%';
            $query->whereHas('studentAssignments.project', fn (Builder $p) => $p->where('title', 'like', $pname));
        }
        if ($request->filled('project_status') && $request->query('project_status') !== 'all') {
            $pstatus = $request->query('project_status');
            $query->whereHas('studentAssignments.project', fn (Builder $p) => $p->where('status', $pstatus));
        }

        // Internship Dates & Company Links
        if ($request->filled('start_date')) {
            $startDate = $request->query('start_date');
            $query->whereHas('studentAssignments', fn (Builder $sp) => $sp->whereDate('start_date', '>=', $startDate));
        }
        if ($request->filled('end_date')) {
            $endDate = $request->query('end_date');
            $query->whereHas('studentAssignments', fn (Builder $sp) => $sp->whereDate('end_date', '<=', $endDate));
        }
        if ($request->boolean('has_website')) {
            $query->whereHas('internshipRequests', fn (Builder $ir) => $ir->whereNotNull('company_website')->where('company_website', '!=', ''));
        }
        if ($request->boolean('has_linkedin')) {
            $query->whereHas('internshipRequests', fn (Builder $ir) => $ir->whereNotNull('company_linkedin')->where('company_linkedin', '!=', ''));
        }

        // Work Mode (Online / Offline / Hybrid)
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
                    ->whereDoesntHave('submissions', fn (Builder $s) => $s->where('work_mode', '!=', $mode));
            }
        }

        // Weekly Submission Status & Assessment Attendance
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

        return $query;
    }

    private function applySorting(Builder $query, string $sortBy, string $sortDir): void
    {
        switch ($sortBy) {
            case 'name':
            case 'studentName':
                $query->orderBy('users.name', $sortDir);
                break;
            case 'department':
                $query->orderBy('users.department', $sortDir);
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
            'department' => $student->department,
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
        $students = User::with(['studentProfile', 'internshipRequests', 'studentAssignments'])
            ->where('role', User::ROLE_STUDENT)
            ->get();

        $projectsCollection = Project::with(['student.studentProfile', 'guide', 'company', 'internshipRequest', 'technologies', 'studentProjects'])
            ->orderByDesc('id')
            ->get();

        $requestsCollection = InternshipRequest::with(['student.studentProfile', 'project'])
            ->orderByDesc('submitted_at')
            ->orderByDesc('id')
            ->get();

        $guides = User::with('guideProfile')
            ->where('role', User::ROLE_GUIDE)
            ->orderBy('name')
            ->get()
            ->map->toFrontendArray()
            ->values();

        $totalStudents = $students->count();
        $placedStudents = $students->filter(function (User $s) {
            return $s->studentAssignments->isNotEmpty()
                || $s->internshipRequests->contains('status', InternshipRequest::STATUS_APPROVED);
        })->count();
        $notPlacedStudents = max(0, $totalStudents - $placedStudents);
        $ongoingInternships = StudentProject::where('status', StudentProject::STATUS_ACTIVE)->count();
        $completedInternships = StudentProject::where('status', StudentProject::STATUS_COMPLETED)->count();
        $totalCompanies = Company::count();
        $totalProjects = $projectsCollection->count();
        $totalAssignedGuides = StudentProject::distinct('guide_id')->count('guide_id');

        $departments = $students->pluck('department')
            ->merge($projectsCollection->pluck('student.department'))
            ->filter()
            ->unique()
            ->sort()
            ->values();

        $allocatedStudentIdsByDept = StudentProject::with('student')
            ->get()
            ->groupBy(fn (StudentProject $sp) => $sp->student?->department)
            ->map(fn ($group) => $group->pluck('student_id')->unique()->count());

        $pendingStudentsByDept = $requestsCollection
            ->where('status', InternshipRequest::STATUS_PENDING)
            ->groupBy(fn (InternshipRequest $r) => $r->student?->department)
            ->map(fn ($group) => $group->pluck('student_id')->unique()->count());

        $departmentStats = $departments->map(function (string $dept) use ($students, $allocatedStudentIdsByDept, $pendingStudentsByDept) {
            $eligible = $students->where('department', $dept)->count();
            $allocated = (int) ($allocatedStudentIdsByDept[$dept] ?? 0);
            $pending = (int) ($pendingStudentsByDept[$dept] ?? 0);
            $remaining = max(0, $eligible - $allocated);

            return [
                'department' => $dept,
                'eligible' => $eligible,
                'allocated' => $allocated,
                'pending' => $pending,
                'remaining' => $remaining,
            ];
        })->values();

        return [
            'summary' => [
                'totalStudents' => $totalStudents,
                'placedStudents' => $placedStudents,
                'notPlacedStudents' => $notPlacedStudents,
                'ongoingInternships' => $ongoingInternships,
                'completedInternships' => $completedInternships,
                'totalCompanies' => $totalCompanies,
                'totalProjects' => $totalProjects,
                'totalAssignedGuides' => $totalAssignedGuides,
            ],
            'departmentStats' => $departmentStats,
            'projects' => $projectsCollection->map->toFrontendArray()->values(),
            'requests' => $requestsCollection->map->toFrontendArray()->values(),
            'guides' => $guides,
        ];
    }
}
