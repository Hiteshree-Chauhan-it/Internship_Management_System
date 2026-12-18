<?php

namespace Tests\Feature;

use App\Models\Company;
use App\Models\InternshipRequest;
use App\Models\Notification;
use App\Models\Project;
use App\Models\Submission;
use App\Models\User;
use App\Models\WeeklyTask;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\PersonalAccessToken;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class InternshipWorkflowTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('reports');
        $this->seed(DatabaseSeeder::class);
    }

    public function test_login_with_valid_credentials_and_logout(): void
    {
        $loginResponse = $this->postJson('/api/login', [
            'email' => 'aarav.sharma@college.edu',
            'password' => 'password123',
        ]);

        $loginResponse->assertOk()
            ->assertJsonPath('user.email', 'aarav.sharma@college.edu')
            ->assertJsonPath('user.role', 'student')
            ->assertJsonStructure(['token', 'user' => ['id', 'name', 'email', 'role']]);

        $token = $loginResponse->json('token');

        $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/user')
            ->assertOk()
            ->assertJsonPath('user.email', 'aarav.sharma@college.edu');

        $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson('/api/logout')
            ->assertOk();

        // Clear auth guard cache to verify token revocation
        $this->app['auth']->forgetGuards();

        $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/user')
            ->assertUnauthorized();
    }

    public function test_login_with_invalid_credentials_is_rejected(): void
    {
        $this->postJson('/api/login', [
            'email' => 'aarav.sharma@college.edu',
            'password' => 'wrong-password',
        ])->assertUnauthorized();
    }

    public function test_student_cannot_access_admin_apis(): void
    {
        $student = User::where('email', 'aarav.sharma@college.edu')->firstOrFail();
        Sanctum::actingAs($student);

        $this->getJson('/api/admin/dashboard')->assertForbidden();
        $this->getJson('/api/admin/requests')->assertForbidden();
        $this->postJson('/api/admin/companies', [
            'name' => 'Fake Corp',
            'location' => 'Pune',
            'industry' => 'IT',
            'hrContact' => 'hr@fake.com',
        ])->assertForbidden();
    }

    public function test_student_can_create_internship_request_and_cannot_view_another_students_request(): void
    {
        $rohan = User::where('email', 'rohan.d@college.edu')->firstOrFail();
        $priya = User::where('email', 'priya.patel@college.edu')->firstOrFail();

        Sanctum::actingAs($rohan);

        $createResponse = $this->postJson('/api/student/requests', [
            'companyName' => 'Razorpay',
            'companyWebsite' => 'https://razorpay.com',
            'companyLinkedin' => 'https://www.linkedin.com/company/razorpay',
            'location' => 'Bengaluru, KA',
            'roleTitle' => 'Backend Engineering Intern',
            'duration' => '16 Weeks',
            'startDate' => '2026-02-01',
            'endDate' => '2026-05-20',
            'stipend' => '₹30,000 / month',
            'offerLetterRef' => 'RZP-2026-101.pdf',
            'description' => 'Developing payment gateway microservices in PHP and Go.',
        ]);

        $createResponse->assertCreated()
            ->assertJsonPath('request.companyName', 'Razorpay')
            ->assertJsonPath('request.status', 'pending');

        $rohanRequestId = $createResponse->json('request.id');

        // Admin received notification
        $admin = User::where('email', 'admin@college.edu')->firstOrFail();
        $this->assertDatabaseHas('notifications', [
            'user_id' => $admin->id,
            'title' => 'New Internship Request',
        ]);

        // Another student cannot view Rohan's request
        Sanctum::actingAs($priya);
        $this->getJson("/api/student/requests/{$rohanRequestId}")->assertForbidden();
    }

    public function test_admin_can_approve_reject_allocate_prevent_duplicates_and_reassign_guide(): void
    {
        $admin = User::where('email', 'admin@college.edu')->firstOrFail();
        $guide1 = User::where('email', 'guide@college.edu')->firstOrFail();
        $guide2 = User::where('email', 'rajesh.verma@college.edu')->firstOrFail();

        $pendingReq = InternshipRequest::where('status', 'pending')->firstOrFail();
        $secondPendingReq = InternshipRequest::where('status', 'pending')
            ->where('id', '!=', $pendingReq->id)
            ->firstOrFail();

        Sanctum::actingAs($admin);

        // Cannot allocate guide before approval
        $this->postJson("/api/admin/projects/{$pendingReq->id}/allocate-guide", [
            'guideId' => $guide1->id,
            'projectTitle' => 'Premature Allocation',
        ])->assertUnprocessable();

        // Approve request
        $this->putJson("/api/admin/requests/{$pendingReq->id}/approve", [
            'adminRemarks' => 'Offer verified.',
        ])->assertOk()->assertJsonPath('request.status', 'approved');

        $this->assertDatabaseHas('request_reviews', [
            'internship_request_id' => $pendingReq->id,
            'status' => 'approved',
        ]);

        // Allocate guide -> generates unique Project ID (PRJ-YYYY-003 after seeded 001 and 002)
        $allocRes = $this->postJson("/api/admin/projects/{$pendingReq->id}/allocate-guide", [
            'guideId' => $guide1->id,
            'projectTitle' => 'Automated CI/CD Tooling',
        ]);

        $allocRes->assertCreated();
        $projectCode = $allocRes->json('projectId');
        $this->assertMatchesRegularExpression('/^PRJ-\d{4}-003$/', $projectCode);

        // Prevent duplicate project creation for the same request
        $this->postJson("/api/admin/projects/{$pendingReq->id}/allocate-guide", [
            'guideId' => $guide2->id,
            'projectTitle' => 'Duplicate Attempt',
        ])->assertStatus(409);

        // Reassign guide preserves history
        $this->putJson("/api/admin/projects/{$projectCode}/reassign-guide", [
            'guideId' => $guide2->id,
        ])->assertOk()->assertJsonPath('project.guideId', $guide2->id);

        $project = Project::where('project_code', $projectCode)->firstOrFail();
        $this->assertDatabaseCount('project_guides', 4); // 2 seeded + 2 (initial + reassignment)
        $this->assertNotNull(
            $project->guideHistory()->where('guide_id', $guide1->id)->first()?->unassigned_at
        );

        // Reject second pending request
        $this->putJson("/api/admin/requests/{$secondPendingReq->id}/reject", [
            'adminRemarks' => 'Incomplete offer letter.',
        ])->assertOk()->assertJsonPath('request.status', 'rejected');
    }

    public function test_guide_cannot_access_other_guides_project_and_can_evaluate_assigned_submission(): void
    {
        $guideMeera = User::where('email', 'guide@college.edu')->firstOrFail();
        $guideAnand = User::where('email', 'anand.iyer@college.edu')->firstOrFail();

        $aaravProject = Project::where('project_code', 'PRJ-2026-001')->firstOrFail();
        $pendingSubmission = Submission::where('project_id', $aaravProject->id)
            ->where('status', 'submitted')
            ->firstOrFail();

        // Another guide cannot view or evaluate Aarav's project/submission
        Sanctum::actingAs($guideAnand);
        $this->getJson("/api/guide/projects/{$aaravProject->project_code}")->assertForbidden();
        $this->postJson("/api/guide/submissions/{$pendingSubmission->id}/evaluate", [
            'marks' => 85,
            'feedback' => 'Unauthorized check',
        ])->assertForbidden();

        // Assigned guide cannot assign invalid marks outside 0-100
        Sanctum::actingAs($guideMeera);
        $this->postJson("/api/guide/submissions/{$pendingSubmission->id}/evaluate", [
            'marks' => 120,
            'feedback' => 'Out of range marks',
        ])->assertUnprocessable();

        $this->postJson("/api/guide/submissions/{$pendingSubmission->id}/evaluate", [
            'marks' => -5,
            'feedback' => 'Negative marks',
        ])->assertUnprocessable();

        // Valid evaluation succeeds
        $this->postJson("/api/guide/submissions/{$pendingSubmission->id}/evaluate", [
            'marks' => 88,
            'feedback' => 'Great ER diagrams and module breakdown.',
        ])->assertOk()
            ->assertJsonPath('submission.status', 'evaluated')
            ->assertJsonPath('submission.marks', 88);
    }

    public function test_student_can_submit_valid_weekly_report_and_invalid_files_are_rejected(): void
    {
        $aarav = User::where('email', 'aarav.sharma@college.edu')->firstOrFail();
        Sanctum::actingAs($aarav);

        // Invalid extension (.exe) is rejected
        $badFile = UploadedFile::fake()->create('malware.exe', 100, 'application/octet-stream');
        $this->post('/api/student/reports', [
            'weekNumber' => 3,
            'taskTitle' => 'Core Implementation — Sprint 1',
            'hoursWorked' => 40,
            'summary' => 'Completed Sprint 1 tasks.',
            'file' => $badFile,
        ], ['Accept' => 'application/json'])->assertUnprocessable();

        // Valid PDF upload succeeds
        $validPdf = UploadedFile::fake()->create('Week3_Report_Aarav.pdf', 256, 'application/pdf');
        $res = $this->post('/api/student/reports', [
            'weekNumber' => 3,
            'taskTitle' => 'Core Implementation — Sprint 1',
            'hoursWorked' => 40,
            'summary' => 'Implemented API controllers and unit tests.',
            'file' => $validPdf,
        ], ['Accept' => 'application/json']);

        $res->assertCreated()
            ->assertJsonPath('submission.status', 'submitted')
            ->assertJsonPath('submission.attachmentName', 'Week3_Report_Aarav.pdf');

        $submissionId = $res->json('submission.id');
        $submission = Submission::findOrFail($submissionId);
        Storage::disk('reports')->assertExists($submission->attachment_path);

        // Assigned guide can download; unrelated student cannot
        $priya = User::where('email', 'priya.patel@college.edu')->firstOrFail();
        Sanctum::actingAs($priya);
        $this->get("/api/submissions/{$submissionId}/download")->assertForbidden();

        $guideMeera = User::where('email', 'guide@college.edu')->firstOrFail();
        Sanctum::actingAs($guideMeera);
        $this->get("/api/submissions/{$submissionId}/download")->assertOk();
    }

    public function test_notifications_can_be_listed_and_marked_read(): void
    {
        $aarav = User::where('email', 'aarav.sharma@college.edu')->firstOrFail();
        Sanctum::actingAs($aarav);

        $unread = Notification::where('user_id', $aarav->id)->whereNull('read_at')->firstOrFail();

        $this->getJson('/api/notifications')
            ->assertOk()
            ->assertJsonStructure(['notifications']);

        $this->putJson("/api/notifications/{$unread->id}/read")
            ->assertOk()
            ->assertJsonPath('notification.read', true);

        $this->putJson('/api/notifications/read-all')->assertOk();

        $this->assertEquals(
            0,
            Notification::where('user_id', $aarav->id)->whereNull('read_at')->count()
        );
    }

    public function test_hod_dashboard_uses_real_database_stats_and_is_read_only(): void
    {
        $hod = User::where('email', 'hod@college.edu')->firstOrFail();
        Sanctum::actingAs($hod);

        $res = $this->getJson('/api/hod/dashboard');
        $res->assertOk()
            ->assertJsonStructure(['departmentStats', 'projects', 'requests', 'guides']);

        $stats = collect($res->json('departmentStats'));
        $ce = $stats->firstWhere('department', 'Computer Engineering');
        $this->assertNotNull($ce);
        $this->assertEquals(2, $ce['eligible']);
        $this->assertEquals(1, $ce['allocated']);
        $this->assertEquals(1, $ce['pending']);
        $this->assertEquals(1, $ce['remaining']);

        // CSV Export works
        $export = $this->get('/api/hod/allocations/export');
        $export->assertOk();
        $this->assertStringContainsString('PRJ-2026-001', $export->streamedContent());

        // HOD cannot modify allocations
        $this->putJson('/api/admin/projects/PRJ-2026-001/reassign-guide', [
            'guideId' => 7,
        ])->assertForbidden();
    }

    public function test_auth_edge_cases_expired_tokens_and_rate_limiting(): void
    {
        // Unauthenticated and invalid token checks
        $this->getJson('/api/user')->assertUnauthorized();
        $this->withHeader('Authorization', 'Bearer invalid-token-123')
            ->getJson('/api/user')
            ->assertUnauthorized();

        // Empty fields & unknown email
        $this->postJson('/api/login', [])->assertUnprocessable();
        $this->postJson('/api/login', [
            'email' => 'unknown.user@college.edu',
            'password' => 'password123',
        ])->assertUnauthorized();

        // Expired token check
        $login = $this->postJson('/api/login', [
            'email' => 'aarav.sharma@college.edu',
            'password' => 'password123',
        ])->assertOk();
        $tokenPlain = $login->json('token');
        [$tokenId] = explode('|', $tokenPlain, 2);
        PersonalAccessToken::where('id', $tokenId)->update(['expires_at' => now()->subMinute()]);
        $this->app['auth']->forgetGuards();

        $this->withHeader('Authorization', "Bearer {$tokenPlain}")
            ->getJson('/api/user')
            ->assertUnauthorized();

        // Rate limiting after 10 login attempts per minute for same email+IP
        for ($i = 0; $i < 10; $i++) {
            $this->postJson('/api/login', [
                'email' => 'ratelimit@college.edu',
                'password' => 'wrong',
            ])->assertUnauthorized();
        }
        $this->postJson('/api/login', [
            'email' => 'ratelimit@college.edu',
            'password' => 'wrong',
        ])->assertStatus(429);
    }

    public function test_complete_rbac_matrix_across_all_roles(): void
    {
        $student = User::where('email', 'aarav.sharma@college.edu')->firstOrFail();
        $guide = User::where('email', 'guide@college.edu')->firstOrFail();
        $hod = User::where('email', 'hod@college.edu')->firstOrFail();
        $admin = User::where('email', 'admin@college.edu')->firstOrFail();
        $pendingReq = InternshipRequest::where('status', 'pending')->firstOrFail();
        $submission = Submission::where('status', 'submitted')->firstOrFail();

        // Student cannot access Guide or HOD routes or evaluate/approve
        Sanctum::actingAs($student);
        $this->getJson('/api/guide/projects')->assertForbidden();
        $this->getJson('/api/hod/dashboard')->assertForbidden();
        $this->postJson("/api/guide/submissions/{$submission->id}/evaluate", ['marks' => 90, 'feedback' => 'x'])->assertForbidden();
        $this->putJson("/api/admin/requests/{$pendingReq->id}/approve", ['adminRemarks' => 'x'])->assertForbidden();

        // Guide cannot approve requests, allocate guides, or access HOD routes
        Sanctum::actingAs($guide);
        $this->putJson("/api/admin/requests/{$pendingReq->id}/approve", ['adminRemarks' => 'x'])->assertForbidden();
        $this->postJson("/api/admin/projects/{$pendingReq->id}/allocate-guide", ['guideId' => $guide->id, 'projectTitle' => 'x'])->assertForbidden();
        $this->getJson('/api/hod/dashboard')->assertForbidden();

        // HOD cannot mutate anything
        Sanctum::actingAs($hod);
        $this->putJson("/api/admin/requests/{$pendingReq->id}/approve", ['adminRemarks' => 'x'])->assertForbidden();
        $this->postJson("/api/admin/projects/{$pendingReq->id}/allocate-guide", ['guideId' => $guide->id, 'projectTitle' => 'x'])->assertForbidden();
        $this->postJson("/api/guide/submissions/{$submission->id}/evaluate", ['marks' => 90, 'feedback' => 'x'])->assertForbidden();
        $this->postJson('/api/admin/companies', ['name' => 'X', 'location' => 'Y', 'industry' => 'Z', 'hrContact' => 'a@b.com'])->assertForbidden();

        // Admin cannot impersonate student/guide submission/evaluation actions
        Sanctum::actingAs($admin);
        $this->postJson('/api/student/requests', [])->assertForbidden();
        $this->postJson("/api/guide/submissions/{$submission->id}/evaluate", ['marks' => 90, 'feedback' => 'x'])->assertForbidden();
    }

    public function test_student_request_validation_and_duplicate_prevention(): void
    {
        $rohan = User::where('email', 'rohan.d@college.edu')->firstOrFail();
        Sanctum::actingAs($rohan);

        // Invalid URLs, end date before start date, negative stipend
        $this->postJson('/api/student/requests', [
            'companyName' => 'Acme',
            'companyWebsite' => 'not-a-url',
            'companyLinkedin' => 'https://example.com/not-linkedin',
            'location' => 'Pune',
            'roleTitle' => 'Intern',
            'duration' => '16 Weeks',
            'startDate' => '2026-05-01',
            'endDate' => '2026-04-01',
            'stipend' => '-5000',
            'offerLetterRef' => 'REF-1.pdf',
            'description' => 'Test description',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['company_website', 'company_linkedin', 'end_date', 'stipend']);

        // Duplicate active request (Rohan already has a pending request for TCS Innovation Labs)
        $this->postJson('/api/student/requests', [
            'companyName' => 'TCS Innovation Labs',
            'companyWebsite' => 'https://www.tcs.com',
            'companyLinkedin' => 'https://www.linkedin.com/company/tata-consultancy-services',
            'location' => 'Mumbai, MH',
            'roleTitle' => 'Software Engineering Intern',
            'duration' => '16 Weeks',
            'startDate' => '2026-01-20',
            'endDate' => '2026-05-10',
            'stipend' => '₹18,000 / month',
            'offerLetterRef' => 'TCS-DUP.pdf',
            'description' => 'Duplicate attempt',
        ])->assertUnprocessable();
    }

    public function test_admin_cannot_rereview_processed_request_enforces_workload_and_company_tasks_integrity(): void
    {
        $admin = User::where('email', 'admin@college.edu')->firstOrFail();
        $guideMeera = User::where('email', 'guide@college.edu')->firstOrFail();
        $guideRajesh = User::where('email', 'rajesh.verma@college.edu')->firstOrFail();

        $approvedReq = InternshipRequest::where('status', 'approved')->firstOrFail();
        $pendingReq = InternshipRequest::where('status', 'pending')->firstOrFail();

        Sanctum::actingAs($admin);

        // Cannot re-review already approved request
        $this->putJson("/api/admin/requests/{$approvedReq->id}/reject", [
            'adminRemarks' => 'Late rejection',
        ])->assertUnprocessable();

        // Enforce guide workload limit
        $guideMeera->guideProfile()->update(['max_projects' => 1]); // already has PRJ-2026-001
        $this->putJson("/api/admin/requests/{$pendingReq->id}/approve", ['adminRemarks' => 'OK'])->assertOk();
        $this->postJson("/api/admin/projects/{$pendingReq->id}/allocate-guide", [
            'guideId' => $guideMeera->id,
            'projectTitle' => 'Workload Test Project',
        ])->assertUnprocessable();

        // Reassigning PRJ-2026-001 to Rajesh revokes Meera's access
        $this->putJson('/api/admin/projects/PRJ-2026-001/reassign-guide', [
            'guideId' => $guideRajesh->id,
        ])->assertOk();

        Sanctum::actingAs($guideMeera);
        $this->getJson('/api/guide/projects/PRJ-2026-001')->assertForbidden();

        // Company management: update, prevent deleting linked company, delete unlinked company
        Sanctum::actingAs($admin);
        $linkedCompany = Company::firstOrFail();
        $this->putJson("/api/admin/companies/{$linkedCompany->id}", [
            'name' => $linkedCompany->name,
            'location' => 'Pune, Maharashtra',
            'industry' => $linkedCompany->industry,
            'hrContact' => $linkedCompany->hr_contact,
        ])->assertOk()->assertJsonPath('company.location', 'Pune, Maharashtra');

        $this->deleteJson("/api/admin/companies/{$linkedCompany->id}")->assertUnprocessable();

        $unusedCompany = $this->postJson('/api/admin/companies', [
            'name' => 'Temp Partner Co',
            'location' => 'Delhi',
            'industry' => 'Software',
            'hrContact' => 'hr@temp.example.com',
        ])->assertCreated()->json('company');
        $this->deleteJson("/api/admin/companies/{$unusedCompany['id']}")->assertOk();

        // Weekly task soft delete preserves submission history
        $taskWithSubs = WeeklyTask::where('week_number', 1)->firstOrFail();
        $this->deleteJson("/api/admin/tasks/{$taskWithSubs->id}")->assertOk();
        $this->assertSoftDeleted('weekly_tasks', ['id' => $taskWithSubs->id]);
        $this->assertDatabaseHas('submissions', ['weekly_task_id' => $taskWithSubs->id]);
    }

    public function test_report_upload_formats_empty_file_oversized_and_tampering_checks(): void
    {
        $aarav = User::where('email', 'aarav.sharma@college.edu')->firstOrFail();
        $rohan = User::where('email', 'rohan.d@college.edu')->firstOrFail();

        // Student without project cannot submit report
        Sanctum::actingAs($rohan);
        $this->post('/api/student/reports', [
            'weekNumber' => 1,
            'hoursWorked' => 30,
            'summary' => 'No project yet',
            'file' => UploadedFile::fake()->create('report.pdf', 100, 'application/pdf'),
        ], ['Accept' => 'application/json'])->assertUnprocessable();

        Sanctum::actingAs($aarav);

        // 0-byte empty file rejected
        $emptyPdf = UploadedFile::fake()->create('empty.pdf', 0, 'application/pdf');
        $this->post('/api/student/reports', [
            'weekNumber' => 3,
            'hoursWorked' => 40,
            'summary' => 'Empty file check',
            'file' => $emptyPdf,
        ], ['Accept' => 'application/json'])->assertUnprocessable();

        // > 5 MB file rejected
        $largePdf = UploadedFile::fake()->create('huge.pdf', 5200, 'application/pdf');
        $this->post('/api/student/reports', [
            'weekNumber' => 3,
            'hoursWorked' => 40,
            'summary' => 'Oversized check',
            'file' => $largePdf,
        ], ['Accept' => 'application/json'])->assertUnprocessable();

        // Tampering with unrelated projectId rejected
        $validDocx = UploadedFile::fake()->create(
            'Week3.docx',
            120,
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        );
        $this->post('/api/student/reports', [
            'projectId' => 'PRJ-2026-002',
            'weekNumber' => 3,
            'hoursWorked' => 40,
            'summary' => 'Wrong project',
            'file' => $validDocx,
        ], ['Accept' => 'application/json'])->assertForbidden();

        // Valid DOCX succeeds
        $this->post('/api/student/reports', [
            'weekNumber' => 3,
            'hoursWorked' => 40,
            'summary' => 'Valid DOCX report',
            'file' => $validDocx,
        ], ['Accept' => 'application/json'])->assertCreated();

        // Valid DOC succeeds
        $validDoc = UploadedFile::fake()->create('Week4.doc', 120, 'application/msword');
        $this->post('/api/student/reports', [
            'weekNumber' => 4,
            'hoursWorked' => 35,
            'summary' => 'Valid DOC report',
            'file' => $validDoc,
        ], ['Accept' => 'application/json'])->assertCreated();
    }

    public function test_guide_project_task_creation_empty_feedback_and_notification_ownership(): void
    {
        $guideMeera = User::where('email', 'guide@college.edu')->firstOrFail();
        $aarav = User::where('email', 'aarav.sharma@college.edu')->firstOrFail();
        $priya = User::where('email', 'priya.patel@college.edu')->firstOrFail();

        $submission = Submission::where('student_id', $aarav->id)
            ->where('status', 'submitted')
            ->firstOrFail();

        // Empty feedback rejected
        Sanctum::actingAs($guideMeera);
        $this->postJson("/api/guide/submissions/{$submission->id}/evaluate", [
            'marks' => 90,
            'feedback' => '',
        ])->assertUnprocessable();

        // Guide assigns project-specific task -> student notified
        $this->postJson('/api/guide/projects/PRJ-2026-001/tasks', [
            'weekNumber' => 4,
            'title' => 'Security & Code Review',
            'description' => 'Audit endpoints and write PHPUnit tests.',
            'dueDate' => '2026-02-14',
        ])->assertCreated();

        $this->assertDatabaseHas('notifications', [
            'user_id' => $aarav->id,
            'title' => 'New Week 4 Task Assigned',
        ]);

        // Notification ownership: Priya cannot mark Aarav's notification read
        $aaravNotif = Notification::where('user_id', $aarav->id)->firstOrFail();
        Sanctum::actingAs($priya);
        $this->putJson("/api/notifications/{$aaravNotif->id}/read")->assertForbidden();
    }
}
