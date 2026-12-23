<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    public const ROLE_STUDENT = 'student';
    public const ROLE_ADMIN = 'admin';
    public const ROLE_GUIDE = 'guide';
    public const ROLE_HOD = 'hod';

    protected $fillable = [
        'name',
        'email',
        'password',
        'must_change_password',
        'role',
        'department',
        'phone',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'password' => 'hashed',
            'must_change_password' => 'boolean',
        ];
    }

    public function studentProfile(): HasOne
    {
        return $this->hasOne(StudentProfile::class);
    }

    public function guideProfile(): HasOne
    {
        return $this->hasOne(GuideProfile::class);
    }

    public function internshipRequests(): HasMany
    {
        return $this->hasMany(InternshipRequest::class, 'student_id');
    }

    public function studentProjects(): HasMany
    {
        return $this->hasMany(Project::class, 'student_id');
    }

    public function studentAssignments(): HasMany
    {
        return $this->hasMany(StudentProject::class, 'student_id');
    }

    public function assessmentAttendances(): HasMany
    {
        return $this->hasMany(AssessmentAttendance::class, 'student_id');
    }

    public function guidedProjects(): HasMany
    {
        return $this->hasMany(Project::class, 'guide_id');
    }

    public function submissions(): HasMany
    {
        return $this->hasMany(Submission::class, 'student_id');
    }

    public function notifications(): HasMany
    {
        return $this->hasMany(Notification::class);
    }

    public function activityLogs(): HasMany
    {
        return $this->hasMany(ActivityLog::class);
    }

    public function isRole(string $role): bool
    {
        return $this->role === $role;
    }

    public function toFrontendArray(): array
    {
        $this->loadMissing(['studentProfile', 'guideProfile']);

        $data = [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'role' => $this->role,
            'department' => $this->department,
            'phone' => $this->phone,
            'mustChangePassword' => (bool) $this->must_change_password,
        ];

        if ($this->studentProfile) {
            $data['rollNo'] = $this->studentProfile->roll_no;
            $data['semester'] = $this->studentProfile->semester;
            $data['batch'] = $this->studentProfile->batch ?? '2026';
            $data['division'] = $this->studentProfile->division ?? 'A';
            $data['cgpa'] = $this->studentProfile->cgpa !== null
                ? number_format((float) $this->studentProfile->cgpa, 2, '.', '')
                : null;
        }

        if ($this->guideProfile) {
            $data['department'] = $this->guideProfile->department ?: $this->department;
            $data['designation'] = $this->guideProfile->designation;
            $data['specialization'] = $this->guideProfile->specialization;
            $data['maxProjects'] = (int) $this->guideProfile->max_projects;
        } elseif ($this->role === self::ROLE_ADMIN) {
            $data['designation'] = 'Internship Coordinator';
        } elseif ($this->role === self::ROLE_HOD) {
            $data['designation'] = 'Head of Department (HOD)';
        }

        return $data;
    }
}
