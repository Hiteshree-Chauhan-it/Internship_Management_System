<?php

namespace App\Services;

use App\Models\Project;
use App\Models\Submission;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\StreamedResponse;

class GoogleDriveService
{
    public function isConfigured(): bool
    {
        if (! config('services.google_drive.enabled')) {
            return false;
        }

        $credentialsPath = config('services.google_drive.credentials_path');
        if (! $credentialsPath || ! file_exists($credentialsPath)) {
            return false;
        }

        $contents = trim((string) file_get_contents($credentialsPath));
        if ($contents === '') {
            return false;
        }

        $decoded = json_decode($contents, true);

        return is_array($decoded) && ! empty($decoded['client_email'] ?? $decoded['client_id'] ?? null);
    }

    /**
     * Store an uploaded weekly report file in private local storage.
     * Google Drive upload is intentionally skipped unless explicitly enabled with valid credentials.
     */
    public function storeReportFile(UploadedFile $file, Project $project, int $weekNumber): array
    {
        $originalName = basename($file->getClientOriginalName());
        $extension = strtolower($file->getClientOriginalExtension() ?: 'pdf');
        $filename = sprintf(
            '%s-week-%d-%s.%s',
            $project->project_code,
            $weekNumber,
            Str::random(8),
            $extension
        );

        $directory = sprintf('%s/week-%d', $project->project_code, $weekNumber);
        $storedPath = $file->storeAs($directory, $filename, 'reports');

        return [
            'attachment_name' => $originalName,
            'attachment_path' => $storedPath,
            'file_type' => $file->getClientMimeType() ?: $file->getMimeType(),
            'file_size' => $file->getSize(),
            'storage_driver' => 'local',
        ];
    }

    public function hasStoredFile(Submission $submission): bool
    {
        return ! empty($submission->attachment_path)
            && Storage::disk('reports')->exists($submission->attachment_path);
    }

    public function downloadSubmission(Submission $submission, bool $inline = false): ?StreamedResponse
    {
        if (! $this->hasStoredFile($submission)) {
            return null;
        }

        $disk = Storage::disk('reports');
        $mimeType = $submission->file_type ?: ($disk->mimeType($submission->attachment_path) ?: 'application/octet-stream');
        $disposition = $inline ? 'inline' : 'attachment';

        return response()->stream(function () use ($disk, $submission) {
            $stream = $disk->readStream($submission->attachment_path);
            if ($stream !== false) {
                fpassthru($stream);
                fclose($stream);
            }
        }, 200, [
            'Content-Type' => $mimeType,
            'Content-Disposition' => sprintf('%s; filename="%s"', $disposition, addslashes($submission->attachment_name)),
            'Cache-Control' => 'private, no-store, max-age=0',
        ]);
    }
}
