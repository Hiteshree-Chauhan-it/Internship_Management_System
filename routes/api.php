<?php

use App\Http\Controllers\AdminProjectController;
use App\Http\Controllers\AdminRecordController;
use App\Http\Controllers\AdminRequestController;
use App\Http\Controllers\AdminTaskController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\CompanyPartnerController;
use App\Http\Controllers\GuideController;
use App\Http\Controllers\HodGuideImportController;
use App\Http\Controllers\HodStudentImportController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\StudentReportController;
use App\Http\Controllers\StudentRequestController;
use App\Http\Controllers\SuperAdminController;
use Illuminate\Support\Facades\Route;

// Public Authentication Routes
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:login');
Route::post('/forgot-password', [AuthController::class, 'forgotPassword'])->middleware('throttle:login');
Route::post('/reset-password', [AuthController::class, 'resetPassword'])->middleware('throttle:login');

// Protected API Routes
Route::middleware('auth:sanctum')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/user', [AuthController::class, 'user']);
    Route::post('/profile/change-password', [AuthController::class, 'changePassword']);

    // Notifications (all authenticated users, scoped to user_id)
    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::put('/notifications/read-all', [NotificationController::class, 'markAllRead']);
    Route::put('/notifications/{notification}/read', [NotificationController::class, 'markRead']);

    // Protected submission & offer letter download/preview
    Route::get('/submissions/{submission}/download', [StudentReportController::class, 'download']);
    Route::get('/requests/{internshipRequest}/offer-letter', [StudentRequestController::class, 'offerLetter']);

    // Company Partners (Admin / T&P & HOD)
    Route::middleware('role:admin,hod')->group(function () {
        Route::get('/company-partners', [CompanyPartnerController::class, 'index']);
        Route::get('/company-partners/export-pdf', [CompanyPartnerController::class, 'exportPdf']);
    });

    // Student Routes
    Route::middleware('role:student')->prefix('student')->group(function () {
        Route::get('/dashboard', [StudentRequestController::class, 'dashboard']);
        Route::get('/companies', [StudentRequestController::class, 'companies']);
        Route::get('/requests', [StudentRequestController::class, 'index']);
        Route::post('/requests', [StudentRequestController::class, 'store']);
        Route::get('/requests/{internshipRequest}', [StudentRequestController::class, 'show']);
        Route::get('/reports', [StudentReportController::class, 'index']);
        Route::post('/reports', [StudentReportController::class, 'store']);
        Route::put('/reports/{submission}/work-mode', [StudentReportController::class, 'updateWorkMode']);
        Route::get('/attendances', [StudentReportController::class, 'attendances']);
    });

    // Admin Routes
    Route::middleware('role:admin')->prefix('admin')->group(function () {
        Route::get('/dashboard', [AdminRequestController::class, 'dashboard']);
        Route::get('/requests', [AdminRequestController::class, 'index']);
        Route::get('/requests/{internshipRequest}', [AdminRequestController::class, 'show']);
        Route::put('/requests/{internshipRequest}/approve', [AdminRequestController::class, 'approve']);
        Route::put('/requests/{internshipRequest}/reject', [AdminRequestController::class, 'reject']);
        Route::put('/requests/{internshipRequest}/standardize-company', [AdminRequestController::class, 'standardizeCompany']);

        Route::get('/projects', [AdminProjectController::class, 'index']);
        Route::post('/projects/{internshipRequest}/allocate-guide', [AdminProjectController::class, 'allocateGuide']);
        Route::put('/projects/{id}/reassign-guide', [AdminProjectController::class, 'reassignGuide']);
        Route::put('/projects/{id}/complete', [AdminProjectController::class, 'completeProject']);
        Route::post('/projects/{id}/generate-assignments', [AdminProjectController::class, 'generateAssignments']);

        Route::get('/students', [AdminRecordController::class, 'students']);
        Route::get('/guides', [AdminRecordController::class, 'guides']);
        Route::get('/companies', [AdminRecordController::class, 'companies']);
        Route::post('/companies', [AdminRecordController::class, 'storeCompany']);
        Route::put('/companies/{company}', [AdminRecordController::class, 'updateCompany']);
        Route::put('/companies/{company}/merge', [AdminRecordController::class, 'mergeCompany']);
        Route::delete('/companies/{company}', [AdminRecordController::class, 'destroyCompany']);

        Route::get('/tasks', [AdminTaskController::class, 'index']);
        Route::post('/tasks', [AdminTaskController::class, 'store']);
        Route::delete('/tasks/{weeklyTask}', [AdminTaskController::class, 'destroy']);
    });

    // Faculty Guide Routes
    Route::middleware('role:guide')->prefix('guide')->group(function () {
        Route::get('/dashboard', [GuideController::class, 'dashboard']);
        Route::get('/projects', [GuideController::class, 'projects']);
        Route::get('/projects/{id}', [GuideController::class, 'projectDetail']);
        Route::get('/weekly-tasks', [GuideController::class, 'weeklyTasks']);
        Route::post('/projects/{id}/tasks', [GuideController::class, 'createProjectTask']);
        Route::post('/projects/{id}/generate-assignments', [GuideController::class, 'generateAssignments']);
        Route::get('/submissions', [GuideController::class, 'submissions']);
        Route::post('/submissions/{submission}/evaluate', [GuideController::class, 'evaluate']);
        Route::post('/submissions/{submission}/request-revision', [GuideController::class, 'requestRevision']);
        Route::get('/attendances', [GuideController::class, 'attendances']);
        Route::post('/attendances', [GuideController::class, 'recordAttendance']);
        Route::post('/attendances/bulk', [GuideController::class, 'recordBulkAttendance']);
    });

    // HOD / Super Admin (Read-Only + Student Import) Routes
    Route::middleware('role:hod,admin')->prefix('hod')->group(function () {
        Route::get('/dashboard', [SuperAdminController::class, 'dashboard']);
        Route::get('/allocations', [SuperAdminController::class, 'allocations']);
        Route::get('/allocations/export', [SuperAdminController::class, 'export']);
        Route::get('/filter-options', [SuperAdminController::class, 'filterOptions']);
        Route::get('/students', [SuperAdminController::class, 'students']);
        Route::get('/students/{student}', [SuperAdminController::class, 'studentDetail']);
        Route::get('/students-export', [SuperAdminController::class, 'exportFiltered']);
    });

    Route::middleware('role:hod')->prefix('hod/students-import')->group(function () {
        Route::get('/template', [HodStudentImportController::class, 'sampleTemplate']);
        Route::post('/preview', [HodStudentImportController::class, 'preview']);
        Route::post('/commit', [HodStudentImportController::class, 'commit']);
    });

    Route::middleware('role:hod')->prefix('hod/guides-import')->group(function () {
        Route::get('/template', [HodGuideImportController::class, 'sampleTemplate']);
        Route::post('/preview', [HodGuideImportController::class, 'preview']);
        Route::post('/commit', [HodGuideImportController::class, 'commit']);
    });
});
