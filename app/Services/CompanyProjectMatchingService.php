<?php

namespace App\Services;

use App\Models\Company;
use App\Models\InternshipRequest;
use App\Models\Project;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class CompanyProjectMatchingService
{
    public function searchCanonicalCompanies(?string $query = null, int $limit = 15): Collection
    {
        $q = trim((string) $query);
        $canonicalCompanies = Company::whereNull('canonical_company_id')
            ->orderBy('name')
            ->get();

        if ($q === '') {
            return $canonicalCompanies->take($limit)->values();
        }

        $qLower = strtolower($q);
        $qNorm = Company::normalizeName($q);

        return $canonicalCompanies
            ->map(function (Company $company) use ($qLower, $qNorm) {
                $score = $this->scoreCompanyMatch($company, $qLower, $qNorm);
                return ['company' => $company, 'score' => $score];
            })
            ->filter(fn (array $item) => $item['score'] >= 40)
            ->sortByDesc('score')
            ->take($limit)
            ->pluck('company')
            ->values();
    }

    public function findOrCreateCanonicalCompany(
        ?int $selectedCompanyId,
        string $companyName,
        ?string $location = null,
        ?string $website = null,
        ?string $linkedin = null
    ): Company {
        if ($selectedCompanyId) {
            $selected = Company::find($selectedCompanyId);
            if ($selected) {
                return $selected->canonical_company_id
                    ? ($selected->canonicalCompany ?? $selected)
                    : $selected;
            }
        }

        $normalized = Company::normalizeName($companyName);
        $inputAcronym = Company::extractAcronym($companyName);
        $inputCompact = preg_replace('/[^a-z0-9]/', '', strtolower($companyName));

        $allCompanies = Company::with('canonicalCompany')->get();
        foreach ($allCompanies as $candidate) {
            $candNorm = $candidate->normalized_name ?: Company::normalizeName($candidate->name);
            $candAcronym = Company::extractAcronym($candidate->name);

            if (($normalized !== '' && $candNorm === $normalized)
                || ($candAcronym !== '' && ($inputCompact === $candAcronym || $inputAcronym === $candAcronym))) {
                $canonical = $candidate->canonicalCompany ?? $candidate;
                $updates = [];
                if (empty($canonical->website) && ! empty($website)) {
                    $updates['website'] = trim($website);
                }
                if (empty($canonical->linkedin) && ! empty($linkedin)) {
                    $updates['linkedin'] = trim($linkedin);
                }
                if (empty($canonical->location) && ! empty($location)) {
                    $updates['location'] = trim($location);
                }
                if (! empty($updates)) {
                    $canonical->update($updates);
                }

                return $canonical;
            }
        }

        return Company::create([
            'name' => trim($companyName),
            'normalized_name' => $normalized,
            'location' => $location ? trim($location) : 'India',
            'industry' => 'Technology / Corporate',
            'hr_contact' => 'hr@company.example.com',
            'website' => $website ? trim($website) : null,
            'linkedin' => $linkedin ? trim($linkedin) : null,
        ]);
    }

    public function suggestForRequest(InternshipRequest $request): array
    {
        if ($request->internship_type === InternshipRequest::TYPE_INHOUSE) {
            return [
                'companies' => [],
                'projects' => $this->suggestProjectsForInhouse($request),
            ];
        }

        $companyName = (string) ($request->company_name ?: $request->company?->name ?: '');
        $qLower = strtolower(trim($companyName));
        $qNorm = Company::normalizeName($companyName);

        $canonicalCompanies = Company::whereNull('canonical_company_id')->get();
        $matchedCompanies = $canonicalCompanies
            ->map(function (Company $company) use ($request, $qLower, $qNorm) {
                $score = $request->company_id === $company->id
                    ? 100
                    : $this->scoreCompanyMatch($company, $qLower, $qNorm);

                if ($score < 50) {
                    return null;
                }

                $reason = match (true) {
                    $request->company_id === $company->id => 'Linked canonical company record',
                    $score >= 95 => 'Exact standardized company match',
                    $score >= 80 => 'Abbreviation or legal-suffix match',
                    default => "Similar company name ({$score}% match)",
                };

                return [
                    'id' => $company->id,
                    'name' => $company->name,
                    'location' => $company->location,
                    'industry' => $company->industry,
                    'website' => $company->website,
                    'similarityScore' => $score,
                    'matchingReason' => $reason,
                    'isLinked' => $request->company_id === $company->id,
                ];
            })
            ->filter()
            ->sortByDesc('similarityScore')
            ->values();

        $matchedCompanyIds = $matchedCompanies->pluck('id')->all();
        if ($request->company_id && ! in_array($request->company_id, $matchedCompanyIds, true)) {
            $matchedCompanyIds[] = $request->company_id;
        }

        $reqProjectTitle = (string) ($request->project_title ?: $request->role_title ?: '');
        $reqDesc = (string) ($request->description ?: '');

        $projects = Project::with(['company', 'guide', 'internshipRequest'])
            ->withCount('studentProjects')
            ->get();

        $matchedProjects = $projects
            ->map(function (Project $project) use ($matchedCompanyIds, $qNorm, $reqProjectTitle, $reqDesc) {
                $projCompanyId = $project->company_id;
                $projCompanyName = (string) ($project->company?->name ?? $project->internshipRequest?->company_name ?? '');
                $projCompanyNorm = Company::normalizeName($projCompanyName);

                $sameCompany = ($projCompanyId && in_array($projCompanyId, $matchedCompanyIds, true))
                    || ($qNorm !== '' && $projCompanyNorm !== '' && $qNorm === $projCompanyNorm);

                $titleSim = $this->computeTextSimilarity($reqProjectTitle, (string) $project->title);
                $descSim = $this->computeTextSimilarity($reqDesc, (string) ($project->description ?: $project->internshipRequest?->description ?: ''));
                $combinedSim = (int) round(max($titleSim, ($titleSim * 0.7) + ($descSim * 0.3)));

                if (! $sameCompany && $combinedSim < 45) {
                    return null;
                }

                $score = $sameCompany ? max(60, $combinedSim) : $combinedSim;
                $reasons = [];
                if ($sameCompany) {
                    $reasons[] = 'Same company';
                }
                if ($titleSim >= 45) {
                    $reasons[] = "{$titleSim}% project title similarity";
                } elseif ($descSim >= 45) {
                    $reasons[] = "{$descSim}% description similarity";
                }

                $assignedCount = max(1, (int) $project->student_projects_count);

                return [
                    'id' => $project->project_code,
                    'numericId' => $project->id,
                    'title' => $project->title,
                    'companyId' => $project->company_id,
                    'companyName' => $projCompanyName,
                    'guideId' => $project->guide_id,
                    'guideName' => $project->guide?->name ?? '',
                    'assignedStudentsCount' => $assignedCount,
                    'sameCompany' => $sameCompany,
                    'similarityScore' => $score,
                    'matchingReason' => implode(' • ', $reasons) ?: 'Matching company project',
                ];
            })
            ->filter()
            ->sortByDesc('similarityScore')
            ->take(8)
            ->values();

        return [
            'companies' => $matchedCompanies->take(5)->values()->all(),
            'projects' => $matchedProjects->all(),
        ];
    }

    public function mergeCompanyIntoCanonical(Company $duplicate, Company $canonical): void
    {
        if ($duplicate->id === $canonical->id) {
            return;
        }

        DB::transaction(function () use ($duplicate, $canonical) {
            InternshipRequest::where('company_id', $duplicate->id)
                ->update([
                    'company_id' => $canonical->id,
                    'company_name' => $canonical->name,
                ]);

            Project::where('company_id', $duplicate->id)
                ->update(['company_id' => $canonical->id]);

            $duplicate->update(['canonical_company_id' => $canonical->id]);
        });
    }

    private function suggestProjectsForInhouse(InternshipRequest $request): array
    {
        $reqTitle = (string) ($request->project_title ?: $request->role_title ?: '');
        $reqCourse = (string) ($request->course_name ?: '');

        return Project::with(['guide', 'internshipRequest'])
            ->withCount('studentProjects')
            ->whereHas('internshipRequest', fn ($q) => $q->where('internship_type', InternshipRequest::TYPE_INHOUSE))
            ->get()
            ->map(function (Project $project) use ($reqTitle, $reqCourse) {
                $titleSim = $this->computeTextSimilarity($reqTitle, (string) $project->title);
                $sameCourse = $reqCourse !== ''
                    && strtolower($reqCourse) === strtolower((string) $project->internshipRequest?->course_name);

                if (! $sameCourse && $titleSim < 40) {
                    return null;
                }

                $reasons = [];
                if ($sameCourse) {
                    $reasons[] = "Same course ({$reqCourse})";
                }
                if ($titleSim >= 40) {
                    $reasons[] = "{$titleSim}% title similarity";
                }

                return [
                    'id' => $project->project_code,
                    'numericId' => $project->id,
                    'title' => $project->title,
                    'companyId' => null,
                    'companyName' => 'In-House (College)',
                    'guideId' => $project->guide_id,
                    'guideName' => $project->guide?->name ?? '',
                    'assignedStudentsCount' => max(1, (int) $project->student_projects_count),
                    'sameCompany' => true,
                    'similarityScore' => max($titleSim, $sameCourse ? 65 : 0),
                    'matchingReason' => implode(' • ', $reasons),
                ];
            })
            ->filter()
            ->sortByDesc('similarityScore')
            ->take(5)
            ->values()
            ->all();
    }

    private function scoreCompanyMatch(Company $company, string $qLower, string $qNorm): int
    {
        if ($qLower === '' && $qNorm === '') {
            return 0;
        }

        $cLower = strtolower($company->name);
        $cNorm = $company->normalized_name ?: Company::normalizeName($company->name);
        $cAcronym = Company::extractAcronym($company->name);
        $qCompact = preg_replace('/[^a-z0-9]/', '', $qLower);

        if ($cLower === $qLower || ($qNorm !== '' && $cNorm === $qNorm)) {
            return 100;
        }

        if ($cAcronym !== '' && $qCompact !== '' && $cAcronym === $qCompact) {
            return 92;
        }

        if ($qNorm !== '' && $cNorm !== '' && (str_contains($cNorm, $qNorm) || str_contains($qNorm, $cNorm))) {
            return 85;
        }

        if ($cLower !== '' && $qLower !== '' && (str_contains($cLower, $qLower) || str_contains($qLower, $cLower))) {
            return 78;
        }

        similar_text($qNorm ?: $qLower, $cNorm ?: $cLower, $pct);

        return (int) round($pct);
    }

    private function computeTextSimilarity(string $a, string $b): int
    {
        $aTokens = $this->meaningfulTokens($a);
        $bTokens = $this->meaningfulTokens($b);

        if (empty($aTokens) || empty($bTokens)) {
            return 0;
        }

        $intersection = count(array_intersect($aTokens, $bTokens));
        $union = count(array_unique(array_merge($aTokens, $bTokens)));
        $jaccard = $union > 0 ? ($intersection / $union) * 100 : 0;

        similar_text(implode(' ', $aTokens), implode(' ', $bTokens), $seqPct);

        return (int) round(max($jaccard, $seqPct));
    }

    private function meaningfulTokens(string $text): array
    {
        $clean = strtolower(preg_replace('/[^a-z0-9\s]/', ' ', $text));
        $words = preg_split('/\s+/', trim((string) $clean)) ?: [];
        $stop = ['the', 'a', 'an', 'and', 'or', 'of', 'for', 'in', 'on', 'to', 'with', 'using', 'based'];

        return array_values(array_unique(array_filter(
            $words,
            fn (string $w) => strlen($w) >= 2 && ! in_array($w, $stop, true)
        )));
    }
}
