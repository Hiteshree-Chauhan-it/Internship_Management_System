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
    public const STATUS_EVALUATED = 'evaluated';

    protected $fillable = [
        'project_id',
        'student_id',
        'weekly_task_id',
        'week_number',
        'task_title',
        'summary',
        'hours_worked',
        'challenges',
        'attachment_name',
        'attachment_path',
        'file_type',
        'file_size',
        'submitted_at',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'week_number' => 'integer',
            'hours_worked' => 'integer',
            'file_size' => 'integer',
            'submitted_at' => 'datetime',
        ];
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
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

    public function toFrontendArray(): array
    {
        $this->loadMissing(['project', 'student', 'evaluation']);

        return [
            'id' => $this->id,
            'projectId' => $this->project?->project_code ?? '',
            'studentId' => $this->student_id,
            'studentName' => $this->student?->name ?? '',
            'taskId' => $this->weekly_task_id,
            'weekNumber' => (int) $this->week_number,
            'taskTitle' => $this->task_title,
            'summary' => $this->summary,
            'hoursWorked' => (int) $this->hours_worked,
            'challenges' => $this->challenges ?? '',
            'attachmentName' => $this->attachment_name,
            'hasStoredFile' => ! empty($this->attachment_path),
            'fileType' => $this->file_type,
            'fileSize' => $this->file_size,
            'submittedAt' => ($this->submitted_at ?? $this->created_at)?->format('Y-m-d') ?? '',
            'status' => $this->status,
            'marks' => $this->evaluation ? (int) $this->evaluation->marks : null,
            'guideFeedback' => $this->evaluation?->feedback ?? '',
        ];
    }
}
