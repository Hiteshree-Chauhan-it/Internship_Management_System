<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AssessmentAttendance extends Model
{
    use HasFactory;

    public const TYPE_ONLINE = 'online';
    public const TYPE_OFFLINE = 'offline';
    public const TYPE_ABSENT = 'absent';

    protected $fillable = [
        'student_id',
        'student_project_id',
        'project_id',
        'weekly_task_id',
        'week_number',
        'guide_id',
        'attendance_type',
        'assessment_date',
        'remarks',
    ];

    protected function casts(): array
    {
        return [
            'week_number' => 'integer',
            'assessment_date' => 'date:Y-m-d',
        ];
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(User::class, 'student_id');
    }

    public function studentProject(): BelongsTo
    {
        return $this->belongsTo(StudentProject::class);
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function weeklyTask(): BelongsTo
    {
        return $this->belongsTo(WeeklyTask::class);
    }

    public function guide(): BelongsTo
    {
        return $this->belongsTo(User::class, 'guide_id');
    }

    public function toFrontendArray(): array
    {
        $this->loadMissing(['student.studentProfile', 'project', 'guide']);

        $evaluation = Evaluation::whereHas('submission', function ($q) {
            $q->where('project_id', $this->project_id)
                ->where('student_id', $this->student_id)
                ->where('week_number', $this->week_number);
        })
            ->orderByDesc('evaluated_at')
            ->first();

        return [
            'id' => $this->id,
            'studentId' => $this->student_id,
            'studentName' => $this->student?->name ?? '',
            'rollNo' => $this->student?->studentProfile?->roll_no ?? '',
            'studentProjectId' => $this->student_project_id,
            'projectId' => $this->project?->project_code ?? '',
            'projectTitle' => $this->project?->title ?? '',
            'weeklyTaskId' => $this->weekly_task_id,
            'weekNumber' => (int) $this->week_number,
            'guideId' => $this->guide_id,
            'guideName' => $this->guide?->name ?? '',
            'attendanceType' => $this->attendance_type,
            'assessmentDate' => $this->assessment_date?->format('Y-m-d') ?? '',
            'remarks' => $this->remarks ?? '',
            'marks' => $evaluation ? (int) $evaluation->marks : null,
            'totalMarks' => $evaluation ? (int) ($evaluation->total_marks ?? 100) : null,
            'evaluationFeedback' => $evaluation?->feedback ?? '',
        ];
    }
}
