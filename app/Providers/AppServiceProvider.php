<?php

namespace App\Providers;

use App\Models\InternshipRequest;
use App\Models\Project;
use App\Models\Submission;
use App\Policies\InternshipRequestPolicy;
use App\Policies\ProjectPolicy;
use App\Policies\SubmissionPolicy;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        Gate::policy(InternshipRequest::class, InternshipRequestPolicy::class);
        Gate::policy(Project::class, ProjectPolicy::class);
        Gate::policy(Submission::class, SubmissionPolicy::class);

        RateLimiter::for('login', function (Request $request) {
            return Limit::perMinute(10)->by($request->ip().'|'.strtolower((string) $request->input('email')));
        });
    }
}
