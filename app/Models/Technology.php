<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class Technology extends Model
{
    use HasFactory;

    protected $fillable = ['name'];

    public function projects(): BelongsToMany
    {
        return $this->belongsToMany(Project::class, 'project_technology')->withTimestamps();
    }

    public static function syncForProject(Project $project, array|string|null $stack): void
    {
        $names = is_array($stack)
            ? $stack
            : array_filter(array_map('trim', explode(',', (string) $stack)));

        $names = array_values(array_unique(array_filter($names)));
        if (empty($names)) {
            return;
        }

        $ids = [];
        foreach ($names as $name) {
            $tech = self::firstOrCreate(['name' => $name]);
            $ids[] = $tech->id;
        }

        $project->technologies()->sync($ids);
        $project->update(['technology_stack' => implode(', ', $names)]);
    }
}
