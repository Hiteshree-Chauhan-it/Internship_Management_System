<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\AssessmentAttendance;
use App\Models\Company;
use App\Models\InternshipRequest;
use App\Models\Notification;
use App\Models\Project;
use App\Models\StudentProject;
use App\Models\User;
use App\Models\WeeklyTask;
use Illuminate\Foundation\Auth\Access\AuthorizesRequests;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class StudentRequestController extends Controller
{
    use AuthorizesRequests;

    public function dashboard(Request $request): JsonResponse
    {
        $user = $request->user();

        $requests = InternshipRequest::with(['student.studentProfile', 'project'])
            ->where('student_id', $user->id)
            ->orderByDesc('submitted_at')
            ->orderByDesc('id')
            ->get()
            ->map->toFrontendArray()
            ->values();

        $studentProject = StudentProject::with([
            'project.student.studentProfile',
            'project.guide.guideProfile',
            'project.company',
            'project.internshipRequest',
            'project.studentProjects.student.studentProfile',
            'internshipRequest',
        ])
            ->where('student_id', $user->id)
            ->latest('id')
            ->first();

        $project = $studentProject?->project
            ?? Project::with(['student.studentProfile', 'guide.guideProfile', 'company', 'internshipRequest', 'studentProjects.student.studentProfile'])
                ->where('student_id', $user->id)
                ->latest('id')
                ->first();

        $guide = $project?->guide?->toFrontendArray();

        $submissions = $user->submissions()
            ->with(['project', 'student', 'evaluation', 'revisionRequester'])
            ->orderByDesc('submitted_at')
            ->orderByDesc('id')
            ->get()
            ->map->toFrontendArray()
            ->values();

        $tasks = WeeklyTask::with('project')
            ->where(function ($query) use ($project, $studentProject) {
                if ($studentProject) {
                    $query->where('student_project_id', $studentProject->id);
                }
                $query->orWhere(function ($q) use ($project) {
                    $q->whereNull('student_project_id')
                        ->where(function ($inner) use ($project) {
                            $inner->whereNull('project_id');
                            if ($project) {
                                $inner->orWhere('project_id', $project->id);
                            }
                        });
                });
            })
            ->orderBy('week_number')
            ->orderBy('id')
            ->get()
            ->map->toFrontendArray()
            ->values();

        $attendances = AssessmentAttendance::with(['student.studentProfile', 'project', 'guide'])
            ->where('student_id', $user->id)
            ->orderBy('week_number')
            ->get()
            ->map->toFrontendArray()
            ->values();

        return response()->json([
            'requests' => $requests,
            'project' => $project?->toFrontendArray(),
            'studentProject' => $studentProject?->toFrontendArray(),
            'guide' => $guide,
            'submissions' => $submissions,
            'tasks' => $tasks,
            'attendances' => $attendances,
        ]);
    }

    public function index(Request $request): JsonResponse
    {
        $requests = InternshipRequest::with(['student.studentProfile', 'project'])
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

    public function store(Request $request): JsonResponse
    {
        $this->authorize('create', InternshipRequest::class);

        $normalized = [
            'company_name' => $request->input('company_name', $request->input('companyName')),
            'company_website' => $request->input('company_website', $request->input('companyWebsite')),
            'company_linkedin' => $request->input('company_linkedin', $request->input('companyLinkedin')),
            'location' => $request->input('location'),
            'role_title' => $request->input('role_title', $request->input('roleTitle')),
            'duration' => $request->input('duration'),
            'start_date' => $request->input('start_date', $request->input('startDate')),
            'end_date' => $request->input('end_date', $request->input('endDate')),
            'stipend' => $request->input('stipend'),
            'offer_letter_ref' => $request->input('offer_letter_ref', $request->input('offerLetterRef')),
            'description' => $request->input('description'),
        ];

        $validated = validator($normalized, [
            'company_name' => ['required', 'string', 'max:180'],
            'company_website' => ['required', 'url:http,https', 'max:255'],
            'company_linkedin' => [
                'required',
                'url:http,https',
                'max:255',
                function (string $attribute, mixed $value, \Closure $fail) {
                    $host = strtolower((string) parse_url((string) $value, PHP_URL_HOST));
                    if (! str_contains($host, 'linkedin.com')) {
                        $fail('The company LinkedIn URL must be a valid linkedin.com link.');
                    }
                },
            ],
            'location' => ['required', 'string', 'max:180'],
            'role_title' => ['required', 'string', 'max:180'],
            'duration' => ['required', 'string', 'max:60'],
            'start_date' => ['required', 'date'],
            'end_date' => ['required', 'date', 'after_or_equal:start_date'],
            'stipend' => [
                'nullable',
                'string',
                'max:100',
                function (string $attribute, mixed $value, \Closure $fail) {
                    $trimmed = trim((string) $value);
                    if ($trimmed !== '' && preg_match('/^-\s*\d+/', $trimmed)) {
                        $fail('Stipend cannot be a negative amount.');
                    }
                },
            ],
            'offer_letter_ref' => ['required', 'string', 'max:255'],
            'description' => ['required', 'string', 'max:5000'],
        ])->validate();

        $user = $request->user();

        $duplicateExists = InternshipRequest::where('student_id', $user->id)
            ->whereIn('status', [InternshipRequest::STATUS_PENDING, InternshipRequest::STATUS_APPROVED])
            ->whereRaw('LOWER(company_name) = ?', [strtolower(trim($validated['company_name']))])
            ->whereRaw('LOWER(role_title) = ?', [strtolower(trim($validated['role_title']))])
            ->whereDate('start_date', $validated['start_date'])
            ->exists();

        if ($duplicateExists) {
            return response()->json([
                'message' => 'You already have an active internship request for this company, role, and start date.',
            ], 422);
        }

        $internshipRequest = DB::transaction(function () use ($user, $validated) {
            $company = Company::whereRaw('LOWER(name) = ?', [strtolower(trim($validated['company_name']))])->first();

            $created = InternshipRequest::create([
                'student_id' => $user->id,
                'company_id' => $company?->id,
                'company_name' => trim($validated['company_name']),
                'company_website' => trim($validated['company_website']),
                'company_linkedin' => trim($validated['company_linkedin']),
                'location' => trim($validated['location']),
                'role_title' => trim($validated['role_title']),
                'duration' => trim($validated['duration']),
                'start_date' => $validated['start_date'],
                'end_date' => $validated['end_date'],
                'stipend' => $validated['stipend'] ? trim($validated['stipend']) : null,
                'offer_letter_ref' => trim($validated['offer_letter_ref']),
                'description' => trim($validated['description']),
                'status' => InternshipRequest::STATUS_PENDING,
                'admin_remarks' => null,
                'submitted_at' => now(),
            ]);

            $admins = User::where('role', User::ROLE_ADMIN)->get();
            foreach ($admins as $admin) {
                Notification::create([
                    'user_id' => $admin->id,
                    'title' => 'New Internship Request',
                    'message' => "{$user->name} submitted an internship request for {$created->company_name}.",
                ]);
            }

            ActivityLog::record($user->id, 'request_submitted', "Submitted internship request #{$created->id} for {$created->company_name}.");

            return $created;
        });

        return response()->json([
            'request' => $internshipRequest->toFrontendArray(),
        ], 201);
    }
}
