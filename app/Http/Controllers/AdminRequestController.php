<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Company;
use App\Models\InternshipRequest;
use App\Models\Notification;
use App\Models\Project;
use App\Models\RequestReview;
use App\Models\User;
use App\Models\WeeklyTask;
use App\Services\CompanyProjectMatchingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AdminRequestController extends Controller
{
    public function __construct(private readonly CompanyProjectMatchingService $matchingService)
    {
    }

    public function dashboard(): JsonResponse
    {
        $requests = InternshipRequest::with(['student.studentProfile', 'project', 'studentProject.project', 'faculty', 'company'])
            ->orderByDesc('submitted_at')
            ->orderByDesc('id')
            ->get()
            ->map->toFrontendArray()
            ->values();

        $projects = Project::with(['student.studentProfile', 'guide', 'company', 'internshipRequest'])
            ->orderByDesc('id')
            ->get()
            ->map->toFrontendArray()
            ->values();

        $companies = Company::whereNull('canonical_company_id')
            ->orderBy('name')
            ->get()
            ->map->toFrontendArray()
            ->values();

        $minRequired = (int) config('internship.min_weekly_reports', 5);

        $students = User::with(['studentProfile', 'submissions', 'assessmentAttendances'])
            ->where('role', User::ROLE_STUDENT)
            ->orderBy('name')
            ->get()
            ->map(fn (User $student) => AdminRecordController::formatStudentRecord($student, $minRequired))
            ->values();

        $guides = AdminRecordController::formatGuideCollection(
            User::with('guideProfile')
                ->where('role', User::ROLE_GUIDE)
                ->orderBy('name')
                ->get()
        );

        $tasks = WeeklyTask::with('project')
            ->orderBy('week_number')
            ->orderBy('id')
            ->get()
            ->map->toFrontendArray()
            ->values();

        return response()->json([
            'requests' => $requests,
            'projects' => $projects,
            'companies' => $companies,
            'students' => $students,
            'guides' => $guides,
            'tasks' => $tasks,
        ]);
    }

    public function index(Request $request): JsonResponse
    {
        $query = InternshipRequest::with(['student.studentProfile', 'project', 'studentProject.project', 'faculty', 'company'])
            ->orderByDesc('submitted_at')
            ->orderByDesc('id');

        if ($request->filled('status') && $request->input('status') !== 'all') {
            $query->where('status', $request->input('status'));
        }

        return response()->json([
            'requests' => $query->get()->map->toFrontendArray()->values(),
        ]);
    }

    public function show(InternshipRequest $internshipRequest): JsonResponse
    {
        $internshipRequest->load(['student.studentProfile', 'project', 'studentProject.project', 'reviews.admin', 'faculty', 'company']);

        $guides = AdminRecordController::formatGuideCollection(
            User::with('guideProfile')
                ->where('role', User::ROLE_GUIDE)
                ->orderBy('name')
                ->get()
        );

        $project = $internshipRequest->project?->toFrontendArray()
            ?? $internshipRequest->studentProject?->project?->toFrontendArray();

        $suggestions = $this->matchingService->suggestForRequest($internshipRequest);

        return response()->json([
            'request' => $internshipRequest->toFrontendArray(),
            'guides' => $guides,
            'project' => $project,
            'suggestions' => $suggestions,
        ]);
    }

    public function standardizeCompany(Request $request, InternshipRequest $internshipRequest): JsonResponse
    {
        if ($internshipRequest->internship_type === InternshipRequest::TYPE_INHOUSE) {
            return response()->json([
                'message' => 'In-house internships do not link to external companies.',
            ], 422);
        }

        $validated = $request->validate([
            'company_id' => ['nullable', 'integer', 'exists:companies,id'],
            'company_name' => ['nullable', 'string', 'max:180'],
        ]);

        if (empty($validated['company_id']) && empty(trim((string) ($validated['company_name'] ?? '')))) {
            return response()->json([
                'message' => 'Select a canonical company or enter a standardized company name.',
            ], 422);
        }

        $admin = $request->user();

        $updated = DB::transaction(function () use ($internshipRequest, $validated, $admin) {
            $canonical = null;
            if (! empty($validated['company_id'])) {
                $selected = Company::findOrFail($validated['company_id']);
                $canonical = $selected->canonical_company_id
                    ? ($selected->canonicalCompany ?? $selected)
                    : $selected;
            } else {
                $canonical = $this->matchingService->findOrCreateCanonicalCompany(
                    null,
                    (string) $validated['company_name'],
                    $internshipRequest->location,
                    $internshipRequest->company_website,
                    $internshipRequest->company_linkedin
                );
            }

            if ($internshipRequest->company_id && $internshipRequest->company_id !== $canonical->id) {
                $previousCompany = Company::find($internshipRequest->company_id);
                if ($previousCompany && ! $previousCompany->canonical_company_id) {
                    $this->matchingService->mergeCompanyIntoCanonical($previousCompany, $canonical);
                }
            }

            $internshipRequest->update([
                'company_id' => $canonical->id,
                'company_name' => $canonical->name,
            ]);

            if ($internshipRequest->project) {
                $internshipRequest->project->update(['company_id' => $canonical->id]);
            }

            ActivityLog::record(
                $admin->id,
                'company_standardized',
                "Standardized request #{$internshipRequest->id} company to {$canonical->name}."
            );

            return $internshipRequest->fresh(['student.studentProfile', 'project', 'studentProject.project', 'faculty', 'company']);
        });

        return response()->json([
            'request' => $updated->toFrontendArray(),
            'suggestions' => $this->matchingService->suggestForRequest($updated),
        ]);
    }

    public function approve(Request $request, InternshipRequest $internshipRequest): JsonResponse
    {
        return $this->applyReview($request, $internshipRequest, InternshipRequest::STATUS_APPROVED);
    }

    public function reject(Request $request, InternshipRequest $internshipRequest): JsonResponse
    {
        return $this->applyReview($request, $internshipRequest, InternshipRequest::STATUS_REJECTED);
    }

    private function applyReview(Request $request, InternshipRequest $internshipRequest, string $status): JsonResponse
    {
        if ($internshipRequest->status !== InternshipRequest::STATUS_PENDING) {
            return response()->json([
                'message' => "This internship request has already been {$internshipRequest->status}.",
            ], 422);
        }

        $remarks = $request->input('admin_remarks', $request->input('adminRemarks', ''));

        $validated = validator(['remarks' => $remarks], [
            'remarks' => [$status === InternshipRequest::STATUS_REJECTED ? 'required' : 'nullable', 'string', 'max:2000'],
        ])->validate();

        if ($status === InternshipRequest::STATUS_REJECTED && ($internshipRequest->project()->exists() || $internshipRequest->studentProject()->exists())) {
            return response()->json([
                'message' => 'Cannot reject an internship request that already has an allocated project.',
            ], 422);
        }

        $admin = $request->user();

        $updated = DB::transaction(function () use ($internshipRequest, $admin, $status, $validated) {
            $remarksText = trim((string) ($validated['remarks'] ?? ''));

            $internshipRequest->update([
                'status' => $status,
                'admin_remarks' => $remarksText !== '' ? $remarksText : null,
            ]);

            RequestReview::create([
                'internship_request_id' => $internshipRequest->id,
                'admin_id' => $admin->id,
                'status' => $status,
                'remarks' => $remarksText !== '' ? $remarksText : null,
                'reviewed_at' => now(),
            ]);

            $statusLabel = ucfirst($status);
            $targetLabel = $internshipRequest->company_name ?: "In-House ({$internshipRequest->course_name})";
            Notification::create([
                'user_id' => $internshipRequest->student_id,
                'title' => "Internship Request {$statusLabel}",
                'message' => trim("Your request for {$targetLabel} was {$status}. {$remarksText}"),
            ]);

            ActivityLog::record(
                $admin->id,
                "request_{$status}",
                "Marked internship request #{$internshipRequest->id} as {$status}."
            );

            return $internshipRequest->fresh(['student.studentProfile', 'project', 'studentProject.project', 'faculty', 'company']);
        });

        return response()->json([
            'request' => $updated->toFrontendArray(),
        ]);
    }
}
