<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class GuideProfile extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'department',
        'designation',
        'specialization',
        'max_projects',
    ];

    protected function casts(): array
    {
        return [
            'max_projects' => 'integer',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
