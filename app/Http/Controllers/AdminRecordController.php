<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Company;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminRecordController extends Controller
{
    public function students(): JsonResponse
    {
        $students = User::with('studentProfile')
            ->where('role', User::ROLE_STUDENT)
            ->orderBy('name')
            ->get()
            ->map->toFrontendArray()
            ->values();

        return response()->json([
            'students' => $students,
        ]);
    }

    public function guides(): JsonResponse
    {
        $guides = User::with('guideProfile')
            ->where('role', User::ROLE_GUIDE)
            ->orderBy('name')
            ->get()
            ->map->toFrontendArray()
            ->values();

        return response()->json([
            'guides' => $guides,
        ]);
    }

    public function companies(): JsonResponse
    {
        $companies = Company::orderBy('name')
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
