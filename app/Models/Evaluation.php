<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Evaluation extends Model
{
    use HasFactory;

    protected $fillable = [
        'submission_id',
        'student_id',
        'student_project_id',
        'guide_id',
        'marks',
        'total_marks',
        'assessment_type',
        'feedback',
        'evaluated_at',
    ];

    protected function casts(): array
    {
        return [
            'marks' => 'integer',
            'total_marks' => 'integer',
            'evaluated_at' => 'datetime',
        ];
    }

    public function submission(): BelongsTo
    {
        return $this->belongsTo(Submission::class);
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(User::class, 'student_id');
    }

    public function studentProject(): BelongsTo
    {
        return $this->belongsTo(StudentProject::class);
    }

    public function guide(): BelongsTo
    {
        return $this->belongsTo(User::class, 'guide_id');
    }
}
