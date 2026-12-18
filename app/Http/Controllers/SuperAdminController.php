<?php

namespace App\Http\Controllers;

use App\Models\InternshipRequest;
use App\Models\Project;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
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

    private function buildOverviewPayload(): array
    {
        $students = User::with('studentProfile')
            ->where('role', User::ROLE_STUDENT)
            ->get();

        $projectsCollection = Project::with(['student.studentProfile', 'guide', 'company', 'internshipRequest'])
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

        $departments = $students->pluck('department')
            ->merge($projectsCollection->pluck('student.department'))
            ->filter()
            ->unique()
            ->sort()
            ->values();

        $allocatedStudentIdsByDept = $projectsCollection
            ->groupBy(fn (Project $p) => $p->student?->department)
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
            'departmentStats' => $departmentStats,
            'projects' => $projectsCollection->map->toFrontendArray()->values(),
            'requests' => $requestsCollection->map->toFrontendArray()->values(),
            'guides' => $guides,
        ];
    }
}
