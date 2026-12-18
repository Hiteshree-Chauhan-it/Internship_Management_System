<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Project extends Model
{
    use HasFactory;

    public const STATUS_ACTIVE = 'active';
    public const STATUS_COMPLETED = 'completed';

    protected $fillable = [
        'project_code',
        'internship_request_id',
        'title',
        'student_id',
        'company_id',
        'guide_id',
        'status',
        'allocated_at',
    ];

    protected function casts(): array
    {
        return [
            'allocated_at' => 'datetime',
        ];
    }

    public function internshipRequest(): BelongsTo
    {
        return $this->belongsTo(InternshipRequest::class);
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(User::class, 'student_id');
    }

    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }

    public function guide(): BelongsTo
    {
        return $this->belongsTo(User::class, 'guide_id');
    }

    public function guideHistory(): HasMany
    {
        return $this->hasMany(ProjectGuide::class)->orderByDesc('assigned_at');
    }

    public function weeklyTasks(): HasMany
    {
        return $this->hasMany(WeeklyTask::class);
    }

    public function submissions(): HasMany
    {
        return $this->hasMany(Submission::class)->orderByDesc('submitted_at');
    }

    public function toFrontendArray(): array
    {
        $this->loadMissing(['student.studentProfile', 'guide', 'company', 'internshipRequest']);

        return [
            'id' => $this->project_code,
            'numericId' => $this->id,
            'projectCode' => $this->project_code,
            'internshipRequestId' => $this->internship_request_id,
            'title' => $this->title,
            'companyName' => $this->company?->name ?? $this->internshipRequest?->company_name ?? '',
            'studentId' => $this->student_id,
            'studentName' => $this->student?->name ?? '',
            'rollNo' => $this->student?->studentProfile?->roll_no ?? '',
            'department' => $this->student?->department ?? '',
            'guideId' => $this->guide_id,
            'guideName' => $this->guide?->name ?? '',
            'status' => $this->status,
            'allocatedAt' => ($this->allocated_at ?? $this->created_at)?->format('Y-m-d') ?? '',
        ];
    }
}
