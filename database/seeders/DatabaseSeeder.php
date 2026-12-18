<?php

namespace Database\Seeders;

use App\Models\ActivityLog;
use App\Models\Company;
use App\Models\Evaluation;
use App\Models\GuideProfile;
use App\Models\InternshipRequest;
use App\Models\Notification;
use App\Models\Project;
use App\Models\ProjectGuide;
use App\Models\RequestReview;
use App\Models\StudentProfile;
use App\Models\Submission;
use App\Models\User;
use App\Models\WeeklyTask;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function () {
            $demoPassword = Hash::make(config('internship.demo_password', 'password123'));

            // 1. Users & Profiles
            $aarav = User::create([
                'name' => 'Aarav Sharma',
                'email' => 'aarav.sharma@college.edu',
                'password' => $demoPassword,
                'role' => User::ROLE_STUDENT,
                'department' => 'Computer Engineering',
                'phone' => '+91 98765 43210',
            ]);
            StudentProfile::create([
                'user_id' => $aarav->id,
                'roll_no' => 'CE2023014',
                'semester' => '8th Semester',
                'cgpa' => 8.65,
            ]);

            $priya = User::create([
                'name' => 'Priya Patel',
                'email' => 'priya.patel@college.edu',
                'password' => $demoPassword,
                'role' => User::ROLE_STUDENT,
                'department' => 'Information Technology',
                'phone' => '+91 98765 43211',
            ]);
            StudentProfile::create([
                'user_id' => $priya->id,
                'roll_no' => 'IT2023029',
                'semester' => '8th Semester',
                'cgpa' => 8.90,
            ]);

            $rohan = User::create([
                'name' => 'Rohan Deshmukh',
                'email' => 'rohan.d@college.edu',
                'password' => $demoPassword,
                'role' => User::ROLE_STUDENT,
                'department' => 'Computer Engineering',
                'phone' => '+91 98765 43212',
            ]);
            StudentProfile::create([
                'user_id' => $rohan->id,
                'roll_no' => 'CE2023041',
                'semester' => '8th Semester',
                'cgpa' => 7.95,
            ]);

            $sneha = User::create([
                'name' => 'Sneha Nair',
                'email' => 'sneha.nair@college.edu',
                'password' => $demoPassword,
                'role' => User::ROLE_STUDENT,
                'department' => 'Electronics & Comm.',
                'phone' => '+91 98765 43213',
            ]);
            StudentProfile::create([
                'user_id' => $sneha->id,
                'roll_no' => 'EC2023018',
                'semester' => '8th Semester',
                'cgpa' => 8.40,
            ]);

            $karan = User::create([
                'name' => 'Karan Mehta',
                'email' => 'karan.mehta@college.edu',
                'password' => $demoPassword,
                'role' => User::ROLE_STUDENT,
                'department' => 'Mechanical Engineering',
                'phone' => '+91 98765 43214',
            ]);
            StudentProfile::create([
                'user_id' => $karan->id,
                'roll_no' => 'ME2023012',
                'semester' => '8th Semester',
                'cgpa' => 8.10,
            ]);

            $admin = User::create([
                'name' => 'Prof. Vikram Joshi',
                'email' => 'admin@college.edu',
                'password' => $demoPassword,
                'role' => User::ROLE_ADMIN,
                'department' => 'Training & Placement Cell',
                'phone' => '+91 98200 11223',
            ]);

            $guideMeera = User::create([
                'name' => 'Dr. Meera Kulkarni',
                'email' => 'guide@college.edu',
                'password' => $demoPassword,
                'role' => User::ROLE_GUIDE,
                'department' => 'Computer Engineering',
                'phone' => '+91 98200 22334',
            ]);
            GuideProfile::create([
                'user_id' => $guideMeera->id,
                'designation' => 'Associate Professor',
                'specialization' => 'Web & Cloud Systems',
                'max_projects' => 5,
            ]);

            $guideRajesh = User::create([
                'name' => 'Prof. Rajesh Verma',
                'email' => 'rajesh.verma@college.edu',
                'password' => $demoPassword,
                'role' => User::ROLE_GUIDE,
                'department' => 'Information Technology',
                'phone' => '+91 98200 33445',
            ]);
            GuideProfile::create([
                'user_id' => $guideRajesh->id,
                'designation' => 'Assistant Professor',
                'specialization' => 'Data Science & AI',
                'max_projects' => 5,
            ]);

            $guideAnand = User::create([
                'name' => 'Dr. Anand Iyer',
                'email' => 'anand.iyer@college.edu',
                'password' => $demoPassword,
                'role' => User::ROLE_GUIDE,
                'department' => 'Electronics & Comm.',
                'phone' => '+91 98200 44556',
            ]);
            GuideProfile::create([
                'user_id' => $guideAnand->id,
                'designation' => 'Associate Professor',
                'specialization' => 'Embedded & IoT',
                'max_projects' => 4,
            ]);

            $hod = User::create([
                'name' => 'Dr. Sunita Deshpande',
                'email' => 'hod@college.edu',
                'password' => $demoPassword,
                'role' => User::ROLE_HOD,
                'department' => 'Computer Engineering',
                'phone' => '+91 98200 55667',
            ]);

            // 2. Partner Companies
            $infosys = Company::create([
                'name' => 'Infosys Ltd.',
                'location' => 'Pune, MH',
                'industry' => 'IT Services',
                'hr_contact' => 'hr-campus@infosys.com',
                'website' => 'https://www.infosys.com',
                'linkedin' => 'https://www.linkedin.com/company/infosys',
            ]);

            $tcs = Company::create([
                'name' => 'TCS Innovation Labs',
                'location' => 'Mumbai, MH',
                'industry' => 'Software & Consulting',
                'hr_contact' => 'careers@tcs.com',
                'website' => 'https://www.tcs.com',
                'linkedin' => 'https://www.linkedin.com/company/tata-consultancy-services',
            ]);

            $zoho = Company::create([
                'name' => 'Zoho Corporation',
                'location' => 'Chennai, TN',
                'industry' => 'SaaS / Product',
                'hr_contact' => 'university@zoho.com',
                'website' => 'https://www.zoho.com',
                'linkedin' => 'https://www.linkedin.com/company/zoho',
            ]);

            $bosch = Company::create([
                'name' => 'Bosch India',
                'location' => 'Bengaluru, KA',
                'industry' => 'Embedded & Automotive',
                'hr_contact' => 'campus@bosch.in',
                'website' => 'https://www.bosch.in',
                'linkedin' => 'https://www.linkedin.com/company/bosch-india',
            ]);

            // 3. Internship Requests
            $req1 = InternshipRequest::create([
                'student_id' => $aarav->id,
                'company_id' => $infosys->id,
                'company_name' => 'Infosys Ltd.',
                'company_website' => 'https://www.infosys.com',
                'company_linkedin' => 'https://www.linkedin.com/company/infosys',
                'location' => 'Pune, MH',
                'role_title' => 'Full Stack Developer Intern',
                'duration' => '16 Weeks',
                'start_date' => '2026-01-12',
                'end_date' => '2026-05-02',
                'stipend' => '₹20,000 / month',
                'offer_letter_ref' => 'INF-2026-8841.pdf',
                'description' => 'Working with the enterprise React and Laravel microservices team on internal HR portals.',
                'status' => InternshipRequest::STATUS_APPROVED,
                'admin_remarks' => 'Offer letter verified. Project PRJ-2026-001 created and guide allocated.',
                'submitted_at' => '2026-01-04 09:30:00',
            ]);

            RequestReview::create([
                'internship_request_id' => $req1->id,
                'admin_id' => $admin->id,
                'status' => InternshipRequest::STATUS_APPROVED,
                'remarks' => 'Offer letter verified. Project PRJ-2026-001 created and guide allocated.',
                'reviewed_at' => '2026-01-06 10:30:00',
            ]);

            $req2 = InternshipRequest::create([
                'student_id' => $priya->id,
                'company_id' => $zoho->id,
                'company_name' => 'Zoho Corporation',
                'company_website' => 'https://www.zoho.com',
                'company_linkedin' => 'https://www.linkedin.com/company/zoho',
                'location' => 'Chennai, TN',
                'role_title' => 'Cloud & Analytics Intern',
                'duration' => '16 Weeks',
                'start_date' => '2026-01-15',
                'end_date' => '2026-05-05',
                'stipend' => '₹25,000 / month',
                'offer_letter_ref' => 'ZOHO-INT-442.pdf',
                'description' => 'Building automated reporting pipelines and dashboard widgets for Zoho Analytics.',
                'status' => InternshipRequest::STATUS_APPROVED,
                'admin_remarks' => 'Verified with HR email confirmation.',
                'submitted_at' => '2026-01-05 11:00:00',
            ]);

            RequestReview::create([
                'internship_request_id' => $req2->id,
                'admin_id' => $admin->id,
                'status' => InternshipRequest::STATUS_APPROVED,
                'remarks' => 'Verified with HR email confirmation.',
                'reviewed_at' => '2026-01-07 11:15:00',
            ]);

            InternshipRequest::create([
                'student_id' => $rohan->id,
                'company_id' => $tcs->id,
                'company_name' => 'TCS Innovation Labs',
                'company_website' => 'https://www.tcs.com',
                'company_linkedin' => 'https://www.linkedin.com/company/tata-consultancy-services',
                'location' => 'Mumbai, MH',
                'role_title' => 'Software Engineering Intern',
                'duration' => '16 Weeks',
                'start_date' => '2026-01-20',
                'end_date' => '2026-05-10',
                'stipend' => '₹18,000 / month',
                'offer_letter_ref' => 'TCS-OFFER-9921.pdf',
                'description' => 'Assisting in API testing, CI/CD automation, and internal tooling development.',
                'status' => InternshipRequest::STATUS_PENDING,
                'admin_remarks' => null,
                'submitted_at' => '2026-01-09 14:20:00',
            ]);

            InternshipRequest::create([
                'student_id' => $sneha->id,
                'company_id' => $bosch->id,
                'company_name' => 'Bosch India',
                'company_website' => 'https://www.bosch.in',
                'company_linkedin' => 'https://www.linkedin.com/company/bosch-india',
                'location' => 'Bengaluru, KA',
                'role_title' => 'Embedded Firmware Intern',
                'duration' => '16 Weeks',
                'start_date' => '2026-01-18',
                'end_date' => '2026-05-08',
                'stipend' => '₹22,000 / month',
                'offer_letter_ref' => 'BOSCH-EMB-113.pdf',
                'description' => 'CAN-bus diagnostics firmware testing and sensor calibration.',
                'status' => InternshipRequest::STATUS_PENDING,
                'admin_remarks' => null,
                'submitted_at' => '2026-01-10 09:45:00',
            ]);

            $req5 = InternshipRequest::create([
                'student_id' => $rohan->id,
                'company_id' => null,
                'company_name' => 'Local Web Studio',
                'company_website' => 'https://localwebstudio.example.com',
                'company_linkedin' => 'https://www.linkedin.com/company/local-web-studio',
                'location' => 'Nagpur, MH',
                'role_title' => 'WordPress Intern',
                'duration' => '6 Weeks',
                'start_date' => '2026-01-10',
                'end_date' => '2026-02-20',
                'stipend' => 'Unpaid',
                'offer_letter_ref' => 'LWS-DRAFT.pdf',
                'description' => 'Basic website maintenance.',
                'status' => InternshipRequest::STATUS_REJECTED,
                'admin_remarks' => 'Minimum internship duration required by university norms is 12 weeks.',
                'submitted_at' => '2025-12-28 16:00:00',
            ]);

            RequestReview::create([
                'internship_request_id' => $req5->id,
                'admin_id' => $admin->id,
                'status' => InternshipRequest::STATUS_REJECTED,
                'remarks' => 'Minimum internship duration required by university norms is 12 weeks.',
                'reviewed_at' => '2025-12-30 12:00:00',
            ]);

            // 4. Projects & Guide History
            $proj1 = Project::create([
                'project_code' => 'PRJ-2026-001',
                'internship_request_id' => $req1->id,
                'title' => 'Enterprise HR Workflow Portal',
                'student_id' => $aarav->id,
                'company_id' => $infosys->id,
                'guide_id' => $guideMeera->id,
                'status' => Project::STATUS_ACTIVE,
                'allocated_at' => '2026-01-06 11:00:00',
            ]);

            ProjectGuide::create([
                'project_id' => $proj1->id,
                'guide_id' => $guideMeera->id,
                'assigned_by' => $admin->id,
                'assigned_at' => '2026-01-06 11:00:00',
            ]);

            $proj2 = Project::create([
                'project_code' => 'PRJ-2026-002',
                'internship_request_id' => $req2->id,
                'title' => 'Automated BI Reporting Widgets',
                'student_id' => $priya->id,
                'company_id' => $zoho->id,
                'guide_id' => $guideRajesh->id,
                'status' => Project::STATUS_ACTIVE,
                'allocated_at' => '2026-01-07 11:30:00',
            ]);

            ProjectGuide::create([
                'project_id' => $proj2->id,
                'guide_id' => $guideRajesh->id,
                'assigned_by' => $admin->id,
                'assigned_at' => '2026-01-07 11:30:00',
            ]);

            // 5. Weekly Tasks
            $task1 = WeeklyTask::create([
                'project_id' => null,
                'week_number' => 1,
                'title' => 'Onboarding & System Architecture Study',
                'description' => 'Document company tech stack, team workflow, and project objectives.',
                'due_date' => '2026-01-24',
            ]);

            $task2 = WeeklyTask::create([
                'project_id' => null,
                'week_number' => 2,
                'title' => 'Requirement Analysis & Module Design',
                'description' => 'Prepare ER diagram / component plan for your assigned module.',
                'due_date' => '2026-01-31',
            ]);

            WeeklyTask::create([
                'project_id' => null,
                'week_number' => 3,
                'title' => 'Core Implementation — Sprint 1',
                'description' => 'Submit progress on core feature implementation and unit tests.',
                'due_date' => '2026-02-07',
            ]);

            // 6. Seed sample PDF files & Submissions
            $pdf1Path = $this->createSamplePdf(
                'PRJ-2026-001/week-1/Week1_Report_Aarav.pdf',
                'Week 1 Report - Aarav Sharma (PRJ-2026-001) - Onboarding & System Architecture Study'
            );
            $pdf2Path = $this->createSamplePdf(
                'PRJ-2026-001/week-2/Week2_Report_Aarav.pdf',
                'Week 2 Report - Aarav Sharma (PRJ-2026-001) - Requirement Analysis & Module Design'
            );
            $pdf3Path = $this->createSamplePdf(
                'PRJ-2026-002/week-1/Week1_Report_Priya.pdf',
                'Week 1 Report - Priya Patel (PRJ-2026-002) - Onboarding & System Architecture Study'
            );

            $sub1 = Submission::create([
                'project_id' => $proj1->id,
                'student_id' => $aarav->id,
                'weekly_task_id' => $task1->id,
                'week_number' => 1,
                'task_title' => $task1->title,
                'summary' => 'Completed environment setup, Git workflow training, and documented the HR portal REST APIs.',
                'hours_worked' => 40,
                'challenges' => 'Understanding legacy authentication middleware took extra time.',
                'attachment_name' => 'Week1_Report_Aarav.pdf',
                'attachment_path' => $pdf1Path,
                'file_type' => 'application/pdf',
                'file_size' => Storage::disk('reports')->size($pdf1Path),
                'submitted_at' => '2026-01-23 16:00:00',
                'status' => Submission::STATUS_EVALUATED,
            ]);

            Evaluation::create([
                'submission_id' => $sub1->id,
                'guide_id' => $guideMeera->id,
                'marks' => 92,
                'feedback' => 'Well-structured architecture summary. Keep up the detailed documentation.',
                'evaluated_at' => '2026-01-25 16:15:00',
            ]);

            Submission::create([
                'project_id' => $proj1->id,
                'student_id' => $aarav->id,
                'weekly_task_id' => $task2->id,
                'week_number' => 2,
                'task_title' => $task2->title,
                'summary' => 'Designed the leave approval UI wireframes and database schema proposal for Sprint 1.',
                'hours_worked' => 42,
                'challenges' => 'Aligning validation rules across frontend and backend.',
                'attachment_name' => 'Week2_Report_Aarav.pdf',
                'attachment_path' => $pdf2Path,
                'file_type' => 'application/pdf',
                'file_size' => Storage::disk('reports')->size($pdf2Path),
                'submitted_at' => '2026-01-30 17:10:00',
                'status' => Submission::STATUS_SUBMITTED,
            ]);

            Submission::create([
                'project_id' => $proj2->id,
                'student_id' => $priya->id,
                'weekly_task_id' => $task1->id,
                'week_number' => 1,
                'task_title' => $task1->title,
                'summary' => 'Completed Zoho Analytics SDK onboarding and reviewed existing chart components.',
                'hours_worked' => 38,
                'challenges' => 'None.',
                'attachment_name' => 'Week1_Report_Priya.pdf',
                'attachment_path' => $pdf3Path,
                'file_type' => 'application/pdf',
                'file_size' => Storage::disk('reports')->size($pdf3Path),
                'submitted_at' => '2026-01-24 15:30:00',
                'status' => Submission::STATUS_SUBMITTED,
            ]);

            // 7. Notifications
            Notification::create([
                'user_id' => $aarav->id,
                'title' => 'Internship Request Approved',
                'message' => 'Your internship at Infosys Ltd. was approved. Project ID PRJ-2026-001 has been assigned.',
                'read_at' => null,
            ]);

            Notification::create([
                'user_id' => $aarav->id,
                'title' => 'Guide Allocated',
                'message' => 'Dr. Meera Kulkarni has been assigned as your faculty guide for PRJ-2026-001.',
                'read_at' => null,
            ]);

            Notification::create([
                'user_id' => $aarav->id,
                'title' => 'Week 1 Report Evaluated',
                'message' => 'Dr. Meera Kulkarni evaluated your Week 1 report with 92/100 marks.',
                'read_at' => now(),
            ]);

            Notification::create([
                'user_id' => $admin->id,
                'title' => '2 Pending Internship Requests',
                'message' => 'Rohan Deshmukh and Sneha Nair have submitted internship verification requests.',
                'read_at' => null,
            ]);

            Notification::create([
                'user_id' => $guideMeera->id,
                'title' => 'New Weekly Report Submitted',
                'message' => 'Aarav Sharma submitted Week 2 report for PRJ-2026-001. Ready for evaluation.',
                'read_at' => null,
            ]);

            Notification::create([
                'user_id' => $hod->id,
                'title' => 'Department Allocation Summary Updated',
                'message' => '2 out of 5 students are currently allocated to faculty guides.',
                'read_at' => null,
            ]);

            ActivityLog::record($admin->id, 'seed_initialized', 'Initial demo data seeded for Internship Management System.');
        });
    }

    private function createSamplePdf(string $relativePath, string $lineText): string
    {
        $escaped = str_replace(['\\', '(', ')'], ['\\\\', '\\(', '\\)'], $lineText);
        $stream = "BT /F1 12 Tf 50 750 Td ({$escaped}) Tj ET";
        $len = strlen($stream);

        $pdf = "%PDF-1.4\n"
            ."1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n"
            ."2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n"
            ."3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n"
            ."4 0 obj << /Length {$len} >> stream\n{$stream}\nendstream endobj\n"
            ."5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n"
            ."xref\n0 6\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n0000000241 00000 n \n0000000390 00000 n \n"
            ."trailer << /Size 6 /Root 1 0 R >>\nstartxref\n460\n%%EOF\n";

        Storage::disk('reports')->put($relativePath, $pdf);

        return $relativePath;
    }
}
