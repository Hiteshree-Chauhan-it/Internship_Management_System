<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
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
        'description',
        'technology_stack',
        'student_id',
        'company_id',
        'guide_id',
        'status',
        'is_shared',
        'allocated_at',
    ];

    protected function casts(): array
    {
        return [
            'is_shared' => 'boolean',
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

    public function studentProjects(): HasMany
    {
        return $this->hasMany(StudentProject::class)->orderBy('id');
    }

    public function technologies(): BelongsToMany
    {
        return $this->belongsToMany(Technology::class, 'project_technology')->withTimestamps();
    }

    public function weeklyTasks(): HasMany
    {
        return $this->hasMany(WeeklyTask::class);
    }

    public function submissions(): HasMany
    {
        return $this->hasMany(Submission::class)->orderByDesc('submitted_at');
    }

    public function getWeeklyModes(): array
    {
        $this->loadMissing('submissions');

        $latestByWeek = [];
        foreach ($this->submissions->sortBy('id') as $sub) {
            $latestByWeek[(int) $sub->week_number] = $sub->work_mode ?? Submission::WORK_MODE_ONLINE;
        }
        ksort($latestByWeek);

        $result = [];
        foreach ($latestByWeek as $week => $mode) {
            $result[] = ['weekNumber' => $week, 'workMode' => $mode];
        }

        return $result;
    }

    public function computeWorkMode(): ?string
    {
        $weeklyModes = $this->getWeeklyModes();
        if (empty($weeklyModes)) {
            return null;
        }

        $uniqueModes = array_values(array_unique(array_column($weeklyModes, 'workMode')));

        if (in_array(Submission::WORK_MODE_HYBRID, $uniqueModes, true) || count($uniqueModes) > 1) {
            return Submission::WORK_MODE_HYBRID;
        }

        return $uniqueModes[0];
    }

    public function completedWeeksCount(): int
    {
        $this->loadMissing('submissions');

        return $this->submissions
            ->pluck('week_number')
            ->unique()
            ->count();
    }

    public function toFrontendArray(): array
    {
        $this->loadMissing([
            'student.studentProfile',
            'guide',
            'company',
            'internshipRequest',
            'submissions',
            'studentProjects.student.studentProfile',
            'technologies',
        ]);

        $completedWeeks = $this->completedWeeksCount();
        $minRequiredWeeks = (int) config('internship.min_weekly_reports', 5);

        $teamMembers = $this->studentProjects->map(function (StudentProject $sp) {
            return [
                'studentProjectId' => $sp->id,
                'studentId' => $sp->student_id,
                'studentName' => $sp->student?->name ?? '',
                'rollNo' => $sp->student?->studentProfile?->roll_no ?? '',
                'department' => $sp->student?->department ?? '',
                'status' => $sp->status,
            ];
        })->values()->all();

        if (empty($teamMembers) && $this->student) {
            $teamMembers[] = [
                'studentProjectId' => null,
                'studentId' => $this->student_id,
                'studentName' => $this->student->name,
                'rollNo' => $this->student->studentProfile?->roll_no ?? '',
                'department' => $this->student->department ?? '',
                'status' => $this->status,
            ];
        }

        $technologies = $this->technologies->pluck('name')->values()->all();
        if (empty($technologies) && ! empty($this->technology_stack)) {
            $technologies = array_values(array_filter(array_map('trim', explode(',', $this->technology_stack))));
        }

        return [
            'id' => $this->project_code,
            'numericId' => $this->id,
            'projectCode' => $this->project_code,
            'internshipRequestId' => $this->internship_request_id,
            'title' => $this->title,
            'description' => $this->description ?? $this->internshipRequest?->description ?? '',
            'technologies' => $technologies,
            'technologyStack' => implode(', ', $technologies),
            'internshipType' => $this->internshipRequest?->internship_type ?? InternshipRequest::TYPE_ONLY_INTERNSHIP,
            'courseName' => $this->internshipRequest?->course_name ?? '',
            'companyName' => $this->company?->name
                ?? $this->internshipRequest?->company_name
                ?? ($this->internshipRequest?->internship_type === InternshipRequest::TYPE_INHOUSE ? 'In-House (College)' : ''),
            'companyWebsite' => $this->company?->website ?? $this->internshipRequest?->company_website ?? '',
            'companyLinkedin' => $this->company?->linkedin ?? $this->internshipRequest?->company_linkedin ?? '',
            'startDate' => $this->internshipRequest?->start_date?->format('Y-m-d') ?? '',
            'endDate' => $this->internshipRequest?->end_date?->format('Y-m-d') ?? '',
            'studentId' => $this->student_id,
            'studentName' => $this->student?->name ?? '',
            'rollNo' => $this->student?->studentProfile?->roll_no ?? '',
            'department' => $this->student?->department ?? '',
            'guideId' => $this->guide_id,
            'guideName' => $this->guide?->name ?? '',
            'status' => $this->status,
            'isShared' => (bool) ($this->is_shared || count($teamMembers) > 1),
            'teamMembers' => $teamMembers,
            'workMode' => $this->computeWorkMode(),
            'weeklyModes' => $this->getWeeklyModes(),
            'completedWeeksCount' => $completedWeeks,
            'minRequiredWeeks' => $minRequiredWeeks,
            'isEligibleForCompletion' => $completedWeeks >= $minRequiredWeeks,
            'allocatedAt' => ($this->allocated_at ?? $this->created_at)?->format('Y-m-d') ?? '',
        ];
    }
}
