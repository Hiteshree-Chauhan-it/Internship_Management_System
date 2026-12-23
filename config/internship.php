<?php

return [
    'project_code_prefix' => env('INTERNSHIP_PROJECT_PREFIX', 'PRJ'),
    'project_code_year' => env('INTERNSHIP_PROJECT_YEAR', date('Y')),
    'default_guide_max_projects' => (int) env('INTERNSHIP_DEFAULT_GUIDE_MAX_PROJECTS', 5),
    'report_max_size_kb' => 5120, // 5 MB
    'report_allowed_extensions' => ['pdf', 'doc', 'docx'],
    'min_weekly_reports' => 5,
    'demo_password' => env('DEMO_USER_PASSWORD', 'password123'),
    'departments' => [
        'Computer Engineering',
        'Information Technology',
        'Electronics & Comm.',
        'Mechanical Engineering',
        'Civil Engineering',
        'Electrical Engineering',
        'Artificial Intelligence & Data Science',
    ],
];
