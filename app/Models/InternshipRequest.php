<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class InternshipRequest extends Model
{
    use HasFactory;

    public const STATUS_PENDING = 'pending';
    public const STATUS_APPROVED = 'approved';
    public const STATUS_REJECTED = 'rejected';

    protected $fillable = [
        'student_id',
        'company_id',
        'company_name',
        'company_website',
        'company_linkedin',
        'location',
        'role_title',
        'technology_stack',
        'duration',
        'start_date',
        'end_date',
        'stipend',
        'offer_letter_ref',
        'offer_letter_path',
        'description',
        'status',
        'admin_remarks',
        'submitted_at',
    ];

    protected function casts(): array
    {
        return [
            'start_date' => 'date:Y-m-d',
            'end_date' => 'date:Y-m-d',
            'submitted_at' => 'datetime',
        ];
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(User::class, 'student_id');
    }

    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }

    public function project(): HasOne
    {
        return $this->hasOne(Project::class, 'internship_request_id');
    }

    public function reviews(): HasMany
    {
        return $this->hasMany(RequestReview::class, 'internship_request_id')->orderByDesc('reviewed_at');
    }

    public function toFrontendArray(): array
    {
        $this->loadMissing(['student.studentProfile', 'project']);

        return [
            'id' => $this->id,
            'studentId' => $this->student_id,
            'studentName' => $this->student?->name ?? '',
            'rollNo' => $this->student?->studentProfile?->roll_no ?? '',
            'department' => $this->student?->department ?? '',
            'companyId' => $this->company_id,
            'companyName' => $this->company_name,
            'companyWebsite' => $this->company_website ?? '',
            'companyLinkedin' => $this->company_linkedin ?? '',
            'location' => $this->location,
            'roleTitle' => $this->role_title,
            'technologyStack' => $this->technology_stack ?? '',
            'duration' => $this->duration,
            'startDate' => $this->start_date?->format('Y-m-d') ?? '',
            'endDate' => $this->end_date?->format('Y-m-d') ?? '',
            'stipend' => $this->stipend ?? '',
            'offerLetterRef' => $this->offer_letter_ref,
            'offerLetterPath' => $this->offer_letter_path,
            'description' => $this->description,
            'status' => $this->status,
            'adminRemarks' => $this->admin_remarks ?? '',
            'submittedAt' => ($this->submitted_at ?? $this->created_at)?->format('Y-m-d') ?? '',
            'projectId' => $this->project?->project_code,
        ];
    }
}
