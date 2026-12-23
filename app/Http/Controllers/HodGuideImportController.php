<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\GuideProfile;
use App\Models\User;
use App\Services\SimpleXlsxExporter;
use App\Services\SimpleXlsxReader;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

class HodGuideImportController extends Controller
{
    private const DEFAULT_DEPARTMENT = 'Information Technology';

    public function sampleTemplate(Request $request, SimpleXlsxExporter $xlsxExporter): StreamedResponse|BinaryFileResponse
    {
        $format = strtolower((string) $request->query('format', 'csv'));
        $headers = [
            'guide_name',
            'email',
            'initial_password',
            'department',
        ];
        $rows = [
            ['Brinda Patel', 'brinda@charusat.ac.in', 'password123', 'Computer Engineering'],
            ['Hiren Naik', 'hiren@charusat.ac.in', 'password123', 'Information Technology'],
            ['Dinky Gajjiwala', 'dinky@charusat.ac.in', 'password123', 'Computer Engineering'],
        ];

        if ($format === 'xlsx') {
            $path = $xlsxExporter->createTempXlsx($headers, $rows);

            return response()->download($path, 'guide_import_template.xlsx', [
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
        }, 'guide_import_template.csv', [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    public function preview(Request $request, SimpleXlsxReader $xlsxReader): JsonResponse
    {
        $request->validate([
            'file' => ['required', 'file', 'mimes:csv,txt,xlsx', 'max:5120'],
        ]);

        $file = $request->file('file');
        $ext = strtolower($file->getClientOriginalExtension());

        try {
            $rawRows = $ext === 'xlsx'
                ? $xlsxReader->readRows($file->getRealPath())
                : $this->readCsvRows($file->getRealPath());
        } catch (\Throwable $e) {
            return response()->json([
                'message' => 'Could not parse uploaded file: '.$e->getMessage(),
            ], 422);
        }

        if (count($rawRows) < 2) {
            return response()->json([
                'message' => 'The uploaded file must contain a header row and at least one guide record.',
            ], 422);
        }

        $parsed = $this->validateRows($rawRows);

        return response()->json($parsed);
    }

    public function commit(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'rows' => ['required', 'array', 'min:1'],
            'rows.*.name' => ['required', 'string', 'max:255'],
            'rows.*.email' => ['required', 'email', 'max:255'],
            'rows.*.password' => ['required', 'string', 'min:6', 'max:100'],
            'rows.*.department' => ['required', 'string', 'max:120'],
            'rows.*.designation' => ['nullable', 'string', 'max:120'],
            'rows.*.specialization' => ['nullable', 'string', 'max:150'],
            'rows.*.phone' => ['nullable', 'string', 'max:40'],
            'rows.*.maxProjects' => ['nullable', 'integer', 'min:1', 'max:20'],
        ]);

        $allowedDepartments = $this->allowedDepartmentsMap();

        $existingEmails = User::pluck('email')
            ->map(fn ($e) => strtolower(trim((string) $e)))
            ->flip()
            ->all();

        $imported = 0;
        $duplicates = 0;
        $failedRows = [];

        DB::transaction(function () use ($validated, &$existingEmails, &$imported, &$duplicates, &$failedRows, $allowedDepartments, $request) {
            foreach ($validated['rows'] as $idx => $row) {
                $name = trim((string) $row['name']);
                $email = strtolower(trim((string) $row['email']));
                $password = (string) $row['password'];
                $rawDept = trim((string) $row['department']);
                $canonicalDept = $allowedDepartments[strtolower($rawDept)] ?? null;
                $designation = trim((string) ($row['designation'] ?? '')) ?: 'Faculty Guide';
                $specialization = trim((string) ($row['specialization'] ?? '')) ?: null;
                $phone = trim((string) ($row['phone'] ?? '')) ?: null;
                $maxProjects = max(1, min(20, (int) ($row['maxProjects'] ?? 5)));

                if ($canonicalDept === null) {
                    $failedRows[] = [
                        'rowNumber' => $idx + 1,
                        'name' => $name,
                        'email' => $email,
                        'reason' => "Invalid or unconfigured department: {$rawDept}.",
                    ];
                    continue;
                }

                if (isset($existingEmails[$email])) {
                    $duplicates++;
                    $failedRows[] = [
                        'rowNumber' => $idx + 1,
                        'name' => $name,
                        'email' => $email,
                        'reason' => 'Duplicate Email Address (already exists).',
                    ];
                    continue;
                }

                $user = User::create([
                    'name' => $name,
                    'email' => $email,
                    'password' => Hash::make($password),
                    'must_change_password' => true,
                    'role' => User::ROLE_GUIDE,
                    'department' => $canonicalDept,
                    'phone' => $phone,
                ]);

                GuideProfile::create([
                    'user_id' => $user->id,
                    'department' => $canonicalDept,
                    'designation' => $designation,
                    'specialization' => $specialization,
                    'max_projects' => $maxProjects,
                ]);

                $existingEmails[$email] = true;
                $imported++;
            }

            ActivityLog::record(
                $request->user()->id,
                'guides_bulk_imported',
                "Imported {$imported} internal faculty guides ({$duplicates} duplicates skipped)."
            );
        });

        return response()->json([
            'summary' => [
                'total' => count($validated['rows']),
                'imported' => $imported,
                'failed' => count($failedRows),
                'duplicates' => $duplicates,
            ],
            'failedRows' => $failedRows,
        ]);
    }

    private function readCsvRows(string $filePath): array
    {
        $rows = [];
        $handle = fopen($filePath, 'r');
        if ($handle === false) {
            throw new \RuntimeException('Could not open CSV file.');
        }

        while (($data = fgetcsv($handle)) !== false) {
            if ($data === [null] || implode('', array_map('trim', $data)) === '') {
                continue;
            }
            $rows[] = array_map(fn ($v) => trim((string) preg_replace('/^\xEF\xBB\xBF/', '', (string) $v)), $data);
        }
        fclose($handle);

        return $rows;
    }

    private function allowedDepartmentsMap(): array
    {
        $configured = config('internship.departments', [
            'Computer Engineering',
            'Information Technology',
            'Electronics & Comm.',
            'Mechanical Engineering',
            'Civil Engineering',
            'Electrical Engineering',
            'Artificial Intelligence & Data Science',
        ]);

        $fromDb = User::whereNotNull('department')
            ->where('department', '!=', '')
            ->distinct()
            ->pluck('department')
            ->all();

        $map = [];
        foreach (array_merge($configured, $fromDb) as $dept) {
            $trimmed = trim((string) $dept);
            if ($trimmed !== '') {
                $map[strtolower($trimmed)] = $trimmed;
            }
        }

        return $map;
    }

    private function validateRows(array $rawRows): array
    {
        $headerRow = array_shift($rawRows);
        $colMap = $this->mapHeaders($headerRow);
        $allowedDepartments = $this->allowedDepartmentsMap();

        $existingEmails = User::pluck('email')
            ->map(fn ($e) => strtolower(trim((string) $e)))
            ->flip()
            ->all();

        $seenEmails = [];
        $previewRows = [];
        $validCount = 0;
        $invalidCount = 0;
        $duplicateCount = 0;

        foreach ($rawRows as $idx => $raw) {
            $rowNumber = $idx + 2;
            $name = trim((string) ($raw[$colMap['name']] ?? ''));
            $email = strtolower(trim((string) ($raw[$colMap['email']] ?? '')));
            $password = trim((string) ($raw[$colMap['password']] ?? ''));
            $rawDepartment = $colMap['department'] >= 0 ? trim((string) ($raw[$colMap['department']] ?? '')) : '';
            $canonicalDepartment = $rawDepartment !== '' ? ($allowedDepartments[strtolower($rawDepartment)] ?? null) : null;
            $designation = $colMap['designation'] >= 0 ? trim((string) ($raw[$colMap['designation']] ?? '')) : '';
            $specialization = $colMap['specialization'] >= 0 ? trim((string) ($raw[$colMap['specialization']] ?? '')) : '';
            $phone = $colMap['phone'] >= 0 ? trim((string) ($raw[$colMap['phone']] ?? '')) : '';
            $rawMax = $colMap['maxProjects'] >= 0 ? trim((string) ($raw[$colMap['maxProjects']] ?? '')) : '';
            $maxProjects = $rawMax === '' ? 5 : (int) $rawMax;

            $errors = [];
            $isDuplicate = false;

            if ($name === '') $errors[] = 'Missing Guide Name';
            if ($email === '' || ! filter_var($email, FILTER_VALIDATE_EMAIL)) $errors[] = 'Invalid or missing Email';
            if (strlen($password) < 6) $errors[] = 'Password must be at least 6 characters';
            if ($rawDepartment === '') {
                $errors[] = 'Missing Department';
            } elseif ($canonicalDepartment === null) {
                $errors[] = 'Unrecognized Department (must match configured portal departments)';
            }
            if ($rawMax !== '' && (! ctype_digit($rawMax) || $maxProjects < 1 || $maxProjects > 20)) {
                $errors[] = 'Max Projects must be a number between 1 and 20';
            }

            if ($email !== '') {
                if (isset($existingEmails[$email]) || isset($seenEmails[$email])) {
                    $errors[] = 'Duplicate Email Address';
                    $isDuplicate = true;
                }
                $seenEmails[$email] = true;
            }

            $valid = empty($errors);
            if ($valid) {
                $validCount++;
            } else {
                $invalidCount++;
                if ($isDuplicate) {
                    $duplicateCount++;
                }
            }

            $previewRows[] = [
                'rowNumber' => $rowNumber,
                'name' => $name,
                'email' => $email,
                'password' => $password,
                'department' => $canonicalDepartment ?? $rawDepartment,
                'designation' => $designation,
                'specialization' => $specialization,
                'phone' => $phone,
                'maxProjects' => $maxProjects > 0 ? $maxProjects : 5,
                'valid' => $valid,
                'isDuplicate' => $isDuplicate,
                'reason' => implode('; ', $errors),
            ];
        }

        return [
            'summary' => [
                'total' => count($previewRows),
                'valid' => $validCount,
                'invalid' => $invalidCount,
                'duplicates' => $duplicateCount,
            ],
            'rows' => $previewRows,
        ];
    }

    private function mapHeaders(array $headerRow): array
    {
        $normalized = array_map(
            fn ($h) => strtolower((string) preg_replace('/[^a-z0-9]/i', '', (string) $h)),
            $headerRow
        );

        $find = function (array $candidates, int $fallback) use ($normalized): int {
            foreach ($candidates as $cand) {
                $idx = array_search($cand, $normalized, true);
                if ($idx !== false) {
                    return (int) $idx;
                }
            }

            return $fallback;
        };

        return [
            'name' => $find(['guidename', 'facultyname', 'name', 'fullname'], 0),
            'email' => $find(['email', 'emailaddress'], 1),
            'password' => $find(['initialpassword', 'password'], 2),
            'department' => $find(['department', 'dept'], 3),
            'designation' => $find(['designation', 'role', 'title'], -1),
            'specialization' => $find(['specialization', 'domain', 'area'], -1),
            'phone' => $find(['phone', 'phonenumber', 'mobile', 'contact'], -1),
            'maxProjects' => $find(['maxprojects', 'maxcapacity', 'capacity'], -1),
        ];
    }
}
