<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\StudentProfile;
use App\Models\User;
use App\Services\SimpleXlsxExporter;
use App\Services\SimpleXlsxReader;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

class HodStudentImportController extends Controller
{
    private const DEPARTMENT = 'Information Technology';

    public function sampleTemplate(Request $request, SimpleXlsxExporter $xlsxExporter): StreamedResponse|BinaryFileResponse
    {
        $format = strtolower((string) $request->query('format', 'csv'));
        $headers = [
            'student_id',
            'student_name',
            'email',
            'initial_password',
            'batch',
            'semester',
            'division',
        ];
        $rows = [
            ['IT2026001', 'Ananya Kulkarni', 'ananya.kulkarni@college.edu', 'Welcome@123', '2026', '8th Semester', 'A'],
            ['IT2026002', 'Siddharth Mehta', 'siddharth.mehta@college.edu', 'Welcome@123', '2026', '8th Semester', 'B'],
        ];

        if ($format === 'xlsx') {
            $path = $xlsxExporter->createTempXlsx($headers, $rows);

            return response()->download($path, 'student_import_template.xlsx', [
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
        }, 'student_import_template.csv', [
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
                'message' => 'The uploaded file must contain a header row and at least one student record.',
            ], 422);
        }

        $parsed = $this->validateRows($rawRows);

        return response()->json($parsed);
    }

    public function commit(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'rows' => ['required', 'array', 'min:1'],
            'rows.*.rollNo' => ['required', 'string', 'max:50'],
            'rows.*.name' => ['required', 'string', 'max:255'],
            'rows.*.email' => ['required', 'email', 'max:255'],
            'rows.*.password' => ['required', 'string', 'min:6', 'max:100'],
            'rows.*.batch' => ['required', 'string', 'max:20'],
            'rows.*.semester' => ['required', 'string', 'max:50'],
            'rows.*.division' => ['nullable', 'string', 'max:20'],
        ]);

        $existingRolls = StudentProfile::pluck('roll_no')
            ->map(fn ($r) => strtoupper(trim((string) $r)))
            ->flip()
            ->all();

        $existingEmails = User::pluck('email')
            ->map(fn ($e) => strtolower(trim((string) $e)))
            ->flip()
            ->all();

        $imported = 0;
        $duplicates = 0;
        $failedRows = [];

        DB::transaction(function () use ($validated, &$existingRolls, &$existingEmails, &$imported, &$duplicates, &$failedRows, $request) {
            foreach ($validated['rows'] as $idx => $row) {
                $rollNo = trim((string) $row['rollNo']);
                $name = trim((string) $row['name']);
                $email = strtolower(trim((string) $row['email']));
                $password = (string) $row['password'];
                $batch = trim((string) $row['batch']);
                $semester = trim((string) $row['semester']);
                $division = trim((string) ($row['division'] ?? 'A')) ?: 'A';

                if (isset($existingRolls[strtoupper($rollNo)])) {
                    $duplicates++;
                    $failedRows[] = [
                        'rowNumber' => $idx + 1,
                        'rollNo' => $rollNo,
                        'name' => $name,
                        'email' => $email,
                        'reason' => 'Duplicate Student ID (already exists).',
                    ];
                    continue;
                }

                if (isset($existingEmails[$email])) {
                    $duplicates++;
                    $failedRows[] = [
                        'rowNumber' => $idx + 1,
                        'rollNo' => $rollNo,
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
                    'role' => User::ROLE_STUDENT,
                    'department' => self::DEPARTMENT,
                ]);

                StudentProfile::create([
                    'user_id' => $user->id,
                    'roll_no' => $rollNo,
                    'semester' => $semester,
                    'batch' => $batch,
                    'division' => $division,
                ]);

                $existingRolls[strtoupper($rollNo)] = true;
                $existingEmails[$email] = true;
                $imported++;
            }

            ActivityLog::record(
                $request->user()->id,
                'students_bulk_imported',
                "Imported {$imported} IT students ({$duplicates} duplicates skipped)."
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

    private function validateRows(array $rawRows): array
    {
        $headerRow = array_shift($rawRows);
        $colMap = $this->mapHeaders($headerRow);

        $existingRolls = StudentProfile::pluck('roll_no')
            ->map(fn ($r) => strtoupper(trim((string) $r)))
            ->flip()
            ->all();

        $existingEmails = User::pluck('email')
            ->map(fn ($e) => strtolower(trim((string) $e)))
            ->flip()
            ->all();

        $seenRolls = [];
        $seenEmails = [];

        $previewRows = [];
        $validCount = 0;
        $invalidCount = 0;
        $duplicateCount = 0;

        foreach ($rawRows as $idx => $raw) {
            $rowNumber = $idx + 2; // 1-based including header
            $rollNo = trim((string) ($raw[$colMap['rollNo']] ?? ''));
            $name = trim((string) ($raw[$colMap['name']] ?? ''));
            $email = strtolower(trim((string) ($raw[$colMap['email']] ?? '')));
            $password = trim((string) ($raw[$colMap['password']] ?? ''));
            $batch = trim((string) ($raw[$colMap['batch']] ?? ''));
            $semester = trim((string) ($raw[$colMap['semester']] ?? ''));
            $division = trim((string) ($raw[$colMap['division']] ?? 'A')) ?: 'A';

            $errors = [];
            $isDuplicate = false;

            if ($rollNo === '') $errors[] = 'Missing Student ID / Roll Number';
            if ($name === '') $errors[] = 'Missing Student Name';
            if ($email === '' || ! filter_var($email, FILTER_VALIDATE_EMAIL)) $errors[] = 'Invalid or missing Email';
            if (strlen($password) < 6) $errors[] = 'Password must be at least 6 characters';
            if ($batch === '') $errors[] = 'Missing Batch / Graduation Year';
            if ($semester === '') $errors[] = 'Missing Semester';

            if ($rollNo !== '') {
                $upperRoll = strtoupper($rollNo);
                if (isset($existingRolls[$upperRoll]) || isset($seenRolls[$upperRoll])) {
                    $errors[] = 'Duplicate Student ID';
                    $isDuplicate = true;
                }
                $seenRolls[$upperRoll] = true;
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
                'rollNo' => $rollNo,
                'name' => $name,
                'email' => $email,
                'password' => $password,
                'batch' => $batch,
                'semester' => $semester,
                'division' => $division,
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
            'rollNo' => $find(['studentid', 'rollno', 'rollnumber', 'enrollmentnumber', 'id'], 0),
            'name' => $find(['studentname', 'name', 'fullname'], 1),
            'email' => $find(['email', 'emailaddress'], 2),
            'password' => $find(['initialpassword', 'password'], 3),
            'batch' => $find(['batch', 'graduationyear', 'year'], 4),
            'semester' => $find(['semester', 'sem'], 5),
            'division' => $find(['division', 'div'], 6),
        ];
    }
}
