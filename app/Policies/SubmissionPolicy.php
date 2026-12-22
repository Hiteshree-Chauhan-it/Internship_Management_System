<?php

namespace App\Policies;

use App\Models\Submission;
use App\Models\User;

class SubmissionPolicy
{
    public function view(User $user, Submission $submission): bool
    {
        if ($user->role === User::ROLE_ADMIN || $user->role === User::ROLE_HOD) {
            return true;
        }

        if ($user->role === User::ROLE_STUDENT) {
            return $submission->student_id === $user->id;
        }

        if ($user->role === User::ROLE_GUIDE) {
            $submission->loadMissing(['project', 'studentProject']);
            return ($submission->project && $submission->project->guide_id === $user->id)
                || ($submission->studentProject && $submission->studentProject->guide_id === $user->id);
        }

        return false;
    }

    public function evaluate(User $user, Submission $submission): bool
    {
        if ($user->role !== User::ROLE_GUIDE) {
            return false;
        }

        $submission->loadMissing(['project', 'studentProject']);

        return ($submission->project && $submission->project->guide_id === $user->id)
            || ($submission->studentProject && $submission->studentProject->guide_id === $user->id);
    }
}
