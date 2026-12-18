<?php

namespace App\Policies;

use App\Models\InternshipRequest;
use App\Models\User;

class InternshipRequestPolicy
{
    public function viewAny(User $user): bool
    {
        return in_array($user->role, [User::ROLE_ADMIN, User::ROLE_HOD, User::ROLE_STUDENT], true);
    }

    public function view(User $user, InternshipRequest $internshipRequest): bool
    {
        if (in_array($user->role, [User::ROLE_ADMIN, User::ROLE_HOD], true)) {
            return true;
        }

        return $user->role === User::ROLE_STUDENT
            && $internshipRequest->student_id === $user->id;
    }

    public function create(User $user): bool
    {
        return $user->role === User::ROLE_STUDENT;
    }

    public function review(User $user, InternshipRequest $internshipRequest): bool
    {
        return $user->role === User::ROLE_ADMIN;
    }

    public function allocateGuide(User $user, InternshipRequest $internshipRequest): bool
    {
        return $user->role === User::ROLE_ADMIN;
    }
}
