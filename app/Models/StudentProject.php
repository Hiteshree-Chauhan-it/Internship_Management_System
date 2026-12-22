<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class StudentProject extends Model
{
    use HasFactory;

    public const STATUS_ACTIVE = 'active';
    public const STATUS_COMPLETED = 'completed';

    protected $fillable = [
        'student_id',
        'project_id',
        'internship_request_id',
        'guide_id',
        'start_date',
        'end_date',
        'status',
        'allocated_at',
    ];

    protected function casts(): array
    {
        return [
            'start_date' => 'date:Y-m-d',
            'end_date' => 'date:Y-m-d',
            'allocated_at' => 'datetime',
        ];
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(User::class, 'student_id');
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function internshipRequest(): BelongsTo
    {
        return $this->belongsTo(InternshipRequest::class);
    }

    public function guide(): BelongsTo
    {
        return $this->belongsTo(User::class, 'guide_id');
    }

    public function weeklyTasks(): HasMany
    {
        return $this->hasMany(WeeklyTask::class)->orderBy('week_number');
    }

    public function submissions(): HasMany
    {
        return $this->hasMany(Submission::class)->orderByDesc('submitted_at');
    }

    public function attendances(): HasMany
    {
        return $this->hasMany(AssessmentAttendance::class)->orderBy('week_number');
    }

    public function completedWeeksCount(): int
    {
        $this->loadMissing('submissions');

        return $this->submissions
            ->pluck('week_number')
            ->unique()
            ->count();
    }

    public function computeWorkMode(): ?string
    {
        $this->loadMissing('submissions');
        if ($this->submissions->isEmpty()) {
            return null;
        }

        $latestByWeek = [];
        foreach ($this->submissions->sortBy('id') as $sub) {
            $latestByWeek[(int) $sub->week_number] = $sub->work_mode ?? Submission::WORK_MODE_ONLINE;
        }

        $uniqueModes = array_values(array_unique(array_values($latestByWeek)));
        if (in_array(Submission::WORK_MODE_HYBRID, $uniqueModes, true) || count($uniqueModes) > 1) {
            return Submission::WORK_MODE_HYBRID;
        }

        return $uniqueModes[0] ?? null;
    }

    public function toFrontendArray(): array
    {
        $this->loadMissing(['student.studentProfile', 'project.company', 'guide', 'internshipRequest', 'submissions']);
        $completedWeeks = $this->completedWeeksCount();
        $minRequired = (int) config('internship.min_weekly_reports', 5);

        return [
            'id' => $this->id,
            'studentId' => $this->student_id,
            'studentName' => $this->student?->name ?? '',
            'rollNo' => $this->student?->studentProfile?->roll_no ?? '',
            'email' => $this->student?->email ?? '',
            'department' => $this->student?->department ?? '',
            'projectId' => $this->project?->project_code ?? '',
            'projectNumericId' => $this->project_id,
            'projectTitle' => $this->project?->title ?? '',
            'companyName' => $this->project?->company?->name ?? $this->internshipRequest?->company_name ?? ($this->internshipRequest?->internship_type === InternshipRequest::TYPE_INHOUSE ? 'In-House (College)' : ''),
            'companyWebsite' => $this->project?->company?->website ?? $this->internshipRequest?->company_website ?? '',
            'guideId' => $this->guide_id,
            'guideName' => $this->guide?->name ?? '',
            'startDate' => $this->start_date?->format('Y-m-d') ?? $this->internshipRequest?->start_date?->format('Y-m-d') ?? '',
            'endDate' => $this->end_date?->format('Y-m-d') ?? $this->internshipRequest?->end_date?->format('Y-m-d') ?? '',
            'status' => $this->status,
            'workMode' => $this->computeWorkMode(),
            'completedWeeksCount' => $completedWeeks,
            'minRequiredWeeks' => $minRequired,
            'isEligibleForCompletion' => $completedWeeks >= $minRequired,
            'allocatedAt' => ($this->allocated_at ?? $this->created_at)?->format('Y-m-d') ?? '',
        ];
    }
}
