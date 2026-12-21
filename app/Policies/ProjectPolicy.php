<?php

namespace App\Policies;

use App\Models\Project;
use App\Models\User;

class ProjectPolicy
{
    public function viewAny(User $user): bool
    {
        return in_array($user->role, [User::ROLE_ADMIN, User::ROLE_HOD, User::ROLE_GUIDE], true);
    }

    public function view(User $user, Project $project): bool
    {
        if (in_array($user->role, [User::ROLE_ADMIN, User::ROLE_HOD], true)) {
            return true;
        }

        if ($user->role === User::ROLE_GUIDE) {
            return $project->guide_id === $user->id;
        }

        return $user->role === User::ROLE_STUDENT && (
            $project->student_id === $user->id
            || $project->studentProjects()->where('student_id', $user->id)->exists()
        );
    }

    public function reassignGuide(User $user, Project $project): bool
    {
        return $user->role === User::ROLE_ADMIN;
    }
}
