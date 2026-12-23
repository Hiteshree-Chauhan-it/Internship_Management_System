<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\AssessmentAttendance;
use App\Models\Company;
use App\Models\Project;
use App\Models\StudentProject;
use App\Models\User;
use App\Services\CompanyProjectMatchingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

class AdminRecordController extends Controller
{
    public function __construct(private readonly CompanyProjectMatchingService $matchingService)
    {
    }

    public function students(): JsonResponse
    {
        $minRequired = (int) config('internship.min_weekly_reports', 5);

        $students = User::with([
            'studentProfile',
            'submissions',
            'assessmentAttendances',
        ])
            ->where('role', User::ROLE_STUDENT)
            ->orderBy('name')
            ->get()
            ->map(fn (User $student) => self::formatStudentRecord($student, $minRequired))
            ->values();

        return response()->json([
            'students' => $students,
        ]);
    }

    public static function formatStudentRecord(User $student, int $minRequired): array
    {
        $data = $student->toFrontendArray();
        $completedWeeks = $student->submissions->pluck('week_number')->unique()->count();

        $attendances = $student->assessmentAttendances;
        $totalAtt = $attendances->count();
        $presentAtt = $attendances->whereIn('attendance_type', [
            AssessmentAttendance::TYPE_ONLINE,
            AssessmentAttendance::TYPE_OFFLINE,
        ])->count();

        $data['completedWeeksCount'] = $completedWeeks;
        $data['minRequiredWeeks'] = $minRequired;
        $data['attendancePresent'] = $presentAtt;
        $data['attendanceTotal'] = $totalAtt;

        return $data;
    }

    public function guides(): JsonResponse
    {
        $guides = User::with('guideProfile')
            ->where('role', User::ROLE_GUIDE)
            ->orderBy('name')
            ->get();

        return response()->json([
            'guides' => self::formatGuideCollection($guides),
        ]);
    }

    public static function formatGuideCollection(Collection $guides): Collection
    {
        if ($guides->isEmpty()) {
            return collect();
        }

        $guideIds = $guides->pluck('id')->all();

        $projectCounts = Project::whereIn('guide_id', $guideIds)
            ->selectRaw('guide_id, COUNT(*) as cnt')
            ->groupBy('guide_id')
            ->pluck('cnt', 'guide_id');

        $studentCounts = StudentProject::join('projects', 'student_projects.project_id', '=', 'projects.id')
            ->whereIn('projects.guide_id', $guideIds)
            ->selectRaw('projects.guide_id as guide_id, COUNT(student_projects.id) as cnt')
            ->groupBy('projects.guide_id')
            ->pluck('cnt', 'guide_id');

        $legacyStudentCounts = Project::whereIn('guide_id', $guideIds)
            ->whereDoesntHave('studentProjects')
            ->selectRaw('guide_id, COUNT(*) as cnt')
            ->groupBy('guide_id')
            ->pluck('cnt', 'guide_id');

        return $guides->map(function (User $guide) use ($projectCounts, $studentCounts, $legacyStudentCounts) {
            $data = $guide->toFrontendArray();
            $data['assignedProjectsCount'] = (int) ($projectCounts[$guide->id] ?? 0);
            $data['assignedStudentsCount'] = (int) ($studentCounts[$guide->id] ?? 0) + (int) ($legacyStudentCounts[$guide->id] ?? 0);

            return $data;
        })->values();
    }

    public function companies(): JsonResponse
    {
        $companies = Company::whereNull('canonical_company_id')
            ->orderBy('name')
            ->get()
            ->map->toFrontendArray()
            ->values();

        return response()->json([
            'companies' => $companies,
        ]);
    }

    public function storeCompany(Request $request): JsonResponse
    {
        $input = [
            'name' => $request->input('name'),
            'location' => $request->input('location'),
            'industry' => $request->input('industry'),
            'hr_contact' => $request->input('hr_contact', $request->input('hrContact')),
            'website' => $request->input('website'),
            'linkedin' => $request->input('linkedin'),
        ];

        $validated = validator($input, [
            'name' => ['required', 'string', 'max:180'],
            'location' => ['required', 'string', 'max:180'],
            'industry' => ['required', 'string', 'max:120'],
            'hr_contact' => ['required', 'string', 'max:180'],
            'website' => ['nullable', 'url:http,https', 'max:255'],
            'linkedin' => ['nullable', 'url:http,https', 'max:255'],
        ])->validate();

        $normalized = Company::normalizeName($validated['name']);
        $existing = Company::whereNull('canonical_company_id')
            ->where('normalized_name', $normalized)
            ->first();

        if ($existing) {
            return response()->json([
                'message' => "A standardized company matching '{$existing->name}' already exists.",
            ], 422);
        }

        $company = Company::create([
            'name' => trim($validated['name']),
            'location' => trim($validated['location']),
            'industry' => trim($validated['industry']),
            'hr_contact' => trim($validated['hr_contact']),
            'website' => $validated['website'] ? trim($validated['website']) : null,
            'linkedin' => $validated['linkedin'] ? trim($validated['linkedin']) : null,
        ]);

        ActivityLog::record($request->user()->id, 'company_created', "Added partner company {$company->name}.");

        return response()->json([
            'company' => $company->toFrontendArray(),
        ], 201);
    }

    public function updateCompany(Request $request, Company $company): JsonResponse
    {
        $input = [
            'name' => $request->input('name', $company->name),
            'location' => $request->input('location', $company->location),
            'industry' => $request->input('industry', $company->industry),
            'hr_contact' => $request->input('hr_contact', $request->input('hrContact', $company->hr_contact)),
            'website' => $request->input('website', $company->website),
            'linkedin' => $request->input('linkedin', $company->linkedin),
        ];

        $validated = validator($input, [
            'name' => ['required', 'string', 'max:180'],
            'location' => ['required', 'string', 'max:180'],
            'industry' => ['required', 'string', 'max:120'],
            'hr_contact' => ['required', 'string', 'max:180'],
            'website' => ['nullable', 'url:http,https', 'max:255'],
            'linkedin' => ['nullable', 'url:http,https', 'max:255'],
        ])->validate();

        $company->update([
            'name' => trim($validated['name']),
            'location' => trim($validated['location']),
            'industry' => trim($validated['industry']),
            'hr_contact' => trim($validated['hr_contact']),
            'website' => $validated['website'] ? trim($validated['website']) : null,
            'linkedin' => $validated['linkedin'] ? trim($validated['linkedin']) : null,
        ]);

        ActivityLog::record($request->user()->id, 'company_updated', "Updated partner company {$company->name}.");

        return response()->json([
            'company' => $company->fresh()->toFrontendArray(),
        ]);
    }

    public function mergeCompany(Request $request, Company $company): JsonResponse
    {
        $validated = $request->validate([
            'canonical_company_id' => ['required', 'integer', 'exists:companies,id', 'different:id'],
        ]);

        $canonical = Company::findOrFail($validated['canonical_company_id']);
        if ($canonical->id === $company->id) {
            return response()->json(['message' => 'Cannot merge a company into itself.'], 422);
        }

        $this->matchingService->mergeCompanyIntoCanonical($company, $canonical);

        ActivityLog::record(
            $request->user()->id,
            'company_merged',
            "Merged duplicate company {$company->name} into canonical company {$canonical->name}."
        );

        return response()->json([
            'canonicalCompany' => $canonical->fresh()->toFrontendArray(),
        ]);
    }

    public function destroyCompany(Request $request, Company $company): JsonResponse
    {
        if ($company->internshipRequests()->exists() || $company->projects()->exists()) {
            return response()->json([
                'message' => 'Cannot delete a company that is linked to existing internship requests or projects.',
            ], 422);
        }

        $name = $company->name;
        $company->delete();

        ActivityLog::record($request->user()->id, 'company_deleted', "Deleted partner company {$name}.");

        return response()->json([
            'deleted' => true,
        ]);
    }
}
