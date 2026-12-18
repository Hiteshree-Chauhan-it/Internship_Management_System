<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Company extends Model
{
    use HasFactory;

    protected $fillable = [
        'name',
        'location',
        'industry',
        'hr_contact',
        'website',
        'linkedin',
    ];

    public function internshipRequests(): HasMany
    {
        return $this->hasMany(InternshipRequest::class);
    }

    public function projects(): HasMany
    {
        return $this->hasMany(Project::class);
    }

    public function toFrontendArray(): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'location' => $this->location,
            'industry' => $this->industry,
            'hrContact' => $this->hr_contact,
            'website' => $this->website,
            'linkedin' => $this->linkedin,
        ];
    }
}
