<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class WeeklyTask extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'project_id',
        'week_number',
        'title',
        'description',
        'due_date',
    ];

    protected function casts(): array
    {
        return [
            'week_number' => 'integer',
            'due_date' => 'date:Y-m-d',
        ];
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function submissions(): HasMany
    {
        return $this->hasMany(Submission::class);
    }

    public function toFrontendArray(): array
    {
        $this->loadMissing('project');

        return [
            'id' => $this->id,
            'projectId' => $this->project?->project_code,
            'weekNumber' => (int) $this->week_number,
            'title' => $this->title,
            'description' => $this->description,
            'dueDate' => $this->due_date?->format('Y-m-d') ?? '',
        ];
    }
}
