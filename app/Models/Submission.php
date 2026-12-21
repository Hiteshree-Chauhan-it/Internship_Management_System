<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Submission extends Model
{
    use HasFactory;

    public const STATUS_SUBMITTED = 'submitted';
    public const STATUS_REVISION_REQUIRED = 'revision_required';
    public const STATUS_EVALUATED = 'evaluated';

    public const WORK_MODE_ONLINE = 'online';
    public const WORK_MODE_OFFLINE = 'offline';
    public const WORK_MODE_HYBRID = 'hybrid';

    protected $fillable = [
        'project_id',
        'student_project_id',
        'student_id',
        'weekly_task_id',
        'week_number',
        'task_title',
        'summary',
        'hours_worked',
        'challenges',
        'work_mode',
        'attachment_name',
        'attachment_path',
        'file_type',
        'file_size',
        'submitted_at',
        'status',
        'revision_number',
        'revision_reason',
        'revision_requested_at',
        'revision_requested_by',
        'parent_submission_id',
    ];

    protected function casts(): array
    {
        return [
            'week_number' => 'integer',
            'hours_worked' => 'integer',
            'file_size' => 'integer',
            'revision_number' => 'integer',
            'submitted_at' => 'datetime',
            'revision_requested_at' => 'datetime',
        ];
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function studentProject(): BelongsTo
    {
        return $this->belongsTo(StudentProject::class);
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(User::class, 'student_id');
    }

    public function weeklyTask(): BelongsTo
    {
        return $this->belongsTo(WeeklyTask::class);
    }

    public function evaluation(): HasOne
    {
        return $this->hasOne(Evaluation::class);
    }

    public function parentSubmission(): BelongsTo
    {
        return $this->belongsTo(self::class, 'parent_submission_id');
    }

    public function revisionRequester(): BelongsTo
    {
        return $this->belongsTo(User::class, 'revision_requested_by');
    }

    public function toFrontendArray(): array
    {
        $this->loadMissing(['project', 'student', 'evaluation', 'revisionRequester']);

        return [
            'id' => $this->id,
            'projectId' => $this->project?->project_code ?? '',
            'studentProjectId' => $this->student_project_id,
            'studentId' => $this->student_id,
            'studentName' => $this->student?->name ?? '',
            'taskId' => $this->weekly_task_id,
            'weekNumber' => (int) $this->week_number,
            'taskTitle' => $this->task_title,
            'summary' => $this->summary,
            'hoursWorked' => (int) $this->hours_worked,
            'challenges' => $this->challenges ?? '',
            'workMode' => $this->work_mode ?? self::WORK_MODE_ONLINE,
            'attachmentName' => $this->attachment_name,
            'hasStoredFile' => ! empty($this->attachment_path),
            'fileType' => $this->file_type,
            'fileSize' => $this->file_size,
            'submittedAt' => ($this->submitted_at ?? $this->created_at)?->format('Y-m-d') ?? '',
            'status' => $this->status,
            'revisionNumber' => (int) ($this->revision_number ?? 1),
            'revisionReason' => $this->revision_reason ?? '',
            'revisionRequestedAt' => $this->revision_requested_at?->format('Y-m-d H:i') ?? '',
            'revisionRequestedBy' => $this->revisionRequester?->name ?? '',
            'parentSubmissionId' => $this->parent_submission_id,
            'marks' => $this->evaluation ? (int) $this->evaluation->marks : null,
            'totalMarks' => $this->evaluation ? (int) ($this->evaluation->total_marks ?? 100) : 100,
            'assessmentType' => $this->evaluation?->assessment_type ?? null,
            'guideFeedback' => $this->evaluation?->feedback ?? '',
        ];
    }
}
