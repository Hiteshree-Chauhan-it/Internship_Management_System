<?php

namespace App\Http\Controllers;

use App\Models\Company;
use App\Models\InternshipRequest;
use App\Models\StudentProject;
use App\Services\SimplePdfExporter;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class CompanyPartnerController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $search = strtolower(trim((string) $request->query('search', '')));
        $companies = $this->getPartnerCompanies($search);

        return response()->json([
            'companies' => $companies,
        ]);
    }

    public function exportPdf(Request $request, SimplePdfExporter $pdfExporter): BinaryFileResponse
    {
        $search = strtolower(trim((string) $request->query('search', '')));
        $companies = $this->getPartnerCompanies($search);

        $headers = [
            'Company Name',
            'Location',
            'Industry',
            'Website URL',
            'LinkedIn URL',
            'Projects',
            'Students',
        ];

        $rows = collect($companies)->map(fn (array $c) => [
            $c['name'] ?: '-',
            $c['location'] ?: '-',
            $c['industry'] ?: '-',
            $c['website'] ?: '-',
            $c['linkedin'] ?: '-',
            (string) $c['projectsCount'],
            (string) $c['studentsCount'],
        ])->all();

        $generatedAt = now()->format('Y-m-d H:i');
        $subtitle = "Approved & Allocated Partner Companies: " . count($companies) . "   |   Generated: {$generatedAt}";

        $path = $pdfExporter->createTempPdf(
            'Information Technology - Company Partners Directory',
            $subtitle,
            $headers,
            $rows
        );

        return response()->download($path, 'company_partners_list.pdf', [
            'Content-Type' => 'application/pdf',
        ])->deleteFileAfterSend(true);
    }

    private function getPartnerCompanies(string $search = ''): array
    {
        // Only centralized canonical companies linked to at least one approved & allocated project
        $companies = Company::whereNull('canonical_company_id')
            ->where(function (Builder $q) {
                $q->whereHas('projects')
                    ->orWhereHas('internshipRequests', function (Builder $ir) {
                        $ir->where('status', InternshipRequest::STATUS_APPROVED)
                            ->where(function (Builder $alloc) {
                                $alloc->whereHas('project')->orWhereHas('studentProject');
                            });
                    });
            })
            ->with(['projects', 'internshipRequests'])
            ->orderBy('name')
            ->get();

        return $companies
            ->map(function (Company $company) {
                $approvedRequests = $company->internshipRequests
                    ->where('status', InternshipRequest::STATUS_APPROVED);

                $website = $company->website ?: ($approvedRequests->firstWhere('company_website', '!=', '')?->company_website ?? '');
                $linkedin = $company->linkedin ?: ($approvedRequests->firstWhere('company_linkedin', '!=', '')?->company_linkedin ?? '');
                $location = $company->location ?: ($approvedRequests->first()?->location ?? '');

                $projectIds = $company->projects->pluck('id')->all();
                $studentsCount = ! empty($projectIds)
                    ? StudentProject::whereIn('project_id', $projectIds)->distinct('student_id')->count('student_id')
                    : $approvedRequests->pluck('student_id')->unique()->count();

                return [
                    'id' => $company->id,
                    'name' => $company->name,
                    'location' => $location,
                    'industry' => $company->industry ?: 'Technology / Corporate',
                    'website' => $website,
                    'linkedin' => $linkedin,
                    'projectsCount' => count($projectIds),
                    'studentsCount' => $studentsCount,
                ];
            })
            ->filter(function (array $c) use ($search) {
                if ($search === '') {
                    return true;
                }

                return str_contains(strtolower($c['name']), $search)
                    || str_contains(strtolower($c['location']), $search)
                    || str_contains(strtolower($c['industry']), $search);
            })
            ->values()
            ->all();
    }
}
