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
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AdminRequestController extends Controller
{
    public function dashboard(): JsonResponse
    {
        $requests = InternshipRequest::with(['student.studentProfile', 'project'])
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

        $companies = Company::orderBy('name')
            ->get()
            ->map->toFrontendArray()
            ->values();

        $students = User::with('studentProfile')
            ->where('role', User::ROLE_STUDENT)
            ->orderBy('name')
            ->get()
            ->map->toFrontendArray()
            ->values();

        $guides = User::with('guideProfile')
            ->where('role', User::ROLE_GUIDE)
            ->orderBy('name')
            ->get()
            ->map->toFrontendArray()
            ->values();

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
        $query = InternshipRequest::with(['student.studentProfile', 'project'])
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
        $internshipRequest->load(['student.studentProfile', 'project', 'reviews.admin']);

        $guides = User::with('guideProfile')
            ->where('role', User::ROLE_GUIDE)
            ->orderBy('name')
            ->get()
            ->map->toFrontendArray()
            ->values();

        $project = $internshipRequest->project?->toFrontendArray();

        return response()->json([
            'request' => $internshipRequest->toFrontendArray(),
            'guides' => $guides,
            'project' => $project,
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

        if ($status === InternshipRequest::STATUS_REJECTED && $internshipRequest->project()->exists()) {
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
            Notification::create([
                'user_id' => $internshipRequest->student_id,
                'title' => "Internship Request {$statusLabel}",
                'message' => trim("Your request for {$internshipRequest->company_name} was {$status}. {$remarksText}"),
            ]);

            ActivityLog::record(
                $admin->id,
                "request_{$status}",
                "Marked internship request #{$internshipRequest->id} as {$status}."
            );

            return $internshipRequest->fresh(['student.studentProfile', 'project']);
        });

        return response()->json([
            'request' => $updated->toFrontendArray(),
        ]);
    }
}
