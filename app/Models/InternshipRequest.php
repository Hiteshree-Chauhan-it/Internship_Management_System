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

    public const TYPE_ONLY_INTERNSHIP = 'only_internship';
    public const TYPE_PLACED = 'placed';
    public const TYPE_INHOUSE = 'inhouse';

    protected $fillable = [
        'student_id',
        'internship_type',
        'counsellor_name',
        'counsellor_email',
        'placement_status',
        'eighth_sem_internship_status',
        'internship_mode',
        'company_id',
        'faculty_id',
        'course_name',
        'company_name',
        'company_website',
        'company_linkedin',
        'location',
        'company_address',
        'industry_guide_name',
        'industry_guide_designation',
        'industry_guide_mobile',
        'industry_guide_email',
        'hr_name',
        'hr_contact',
        'hr_email',
        'role_title',
        'project_title',
        'project_category',
        'technology_stack',
        'duration',
        'start_date',
        'end_date',
        'is_stipend_based',
        'stipend',
        'package_ctc',
        'offer_letter_ref',
        'offer_letter_name',
        'offer_letter_path',
        'offer_letter_size',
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
            'is_stipend_based' => 'boolean',
            'offer_letter_size' => 'integer',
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

    public function faculty(): BelongsTo
    {
        return $this->belongsTo(User::class, 'faculty_id');
    }

    public function project(): HasOne
    {
        return $this->hasOne(Project::class, 'internship_request_id');
    }

    public function studentProject(): HasOne
    {
        return $this->hasOne(StudentProject::class, 'internship_request_id');
    }

    public function reviews(): HasMany
    {
        return $this->hasMany(RequestReview::class, 'internship_request_id')->orderByDesc('reviewed_at');
    }

    public function toFrontendArray(): array
    {
        $this->loadMissing(['student.studentProfile', 'project', 'studentProject.project', 'faculty', 'company']);

        $type = $this->internship_type ?? self::TYPE_ONLY_INTERNSHIP;
        $displayCompany = $this->company?->name
            ?: $this->company_name
            ?: ($type === self::TYPE_INHOUSE ? 'In-House (College)' : '');

        $resolvedProjectCode = $this->project?->project_code
            ?? $this->studentProject?->project?->project_code;

        return [
            'id' => $this->id,
            'studentId' => $this->student_id,
            'studentName' => $this->student?->name ?? '',
            'rollNo' => $this->student?->studentProfile?->roll_no ?? '',
            'department' => $this->student?->department ?? '',
            'internshipType' => $type,
            'counsellorName' => $this->counsellor_name ?? '',
            'counsellorEmail' => $this->counsellor_email ?? '',
            'placementStatus' => $this->placement_status ?? '',
            'eighthSemInternshipStatus' => $this->eighth_sem_internship_status ?? '',
            'internshipMode' => $this->internship_mode ?? '',
            'companyId' => $this->company_id,
            'standardizedCompanyName' => $this->company?->name,
            'facultyId' => $this->faculty_id,
            'facultyName' => $this->faculty?->name ?? '',
            'courseName' => $this->course_name ?? '',
            'companyName' => $displayCompany,
            'companyWebsite' => $this->company_website ?? '',
            'companyLinkedin' => $this->company_linkedin ?? '',
            'location' => $this->location ?? ($type === self::TYPE_INHOUSE ? 'College Campus' : ''),
            'companyAddress' => $this->company_address ?? '',
            'industryGuideName' => $this->industry_guide_name ?? '',
            'industryGuideDesignation' => $this->industry_guide_designation ?? '',
            'industryGuideMobile' => $this->industry_guide_mobile ?? '',
            'industryGuideEmail' => $this->industry_guide_email ?? '',
            'hrName' => $this->hr_name ?? '',
            'hrContact' => $this->hr_contact ?? '',
            'hrEmail' => $this->hr_email ?? '',
            'roleTitle' => $this->role_title,
            'projectTitle' => $this->project_title ?? '',
            'projectCategory' => $this->project_category ?? '',
            'technologyStack' => $this->technology_stack ?? '',
            'duration' => $this->duration,
            'startDate' => $this->start_date?->format('Y-m-d') ?? '',
            'endDate' => $this->end_date?->format('Y-m-d') ?? '',
            'isStipendBased' => $this->is_stipend_based,
            'stipend' => $this->stipend ?? '',
            'packageCtc' => $this->package_ctc ?? '',
            'offerLetterRef' => $this->offer_letter_name ?: ($this->offer_letter_ref ?? ''),
            'offerLetterName' => $this->offer_letter_name ?? '',
            'offerLetterSize' => $this->offer_letter_size,
            'hasOfferLetter' => !empty($this->offer_letter_path),
            'description' => $this->description,
            'status' => $this->status,
            'adminRemarks' => $this->admin_remarks ?? '',
            'submittedAt' => ($this->submitted_at ?? $this->created_at)?->format('Y-m-d') ?? '',
            'projectId' => $resolvedProjectCode,
        ];
    }
}
