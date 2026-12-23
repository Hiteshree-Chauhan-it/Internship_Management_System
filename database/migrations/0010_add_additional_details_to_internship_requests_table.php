<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('internship_requests', function (Blueprint $table) {
            // Placement & Academic Details
            $table->string('counsellor_name', 180)->nullable()->after('internship_type');
            $table->string('counsellor_email', 255)->nullable()->after('counsellor_name');
            $table->string('placement_status', 120)->nullable()->after('counsellor_email');
            $table->string('eighth_sem_internship_status', 120)->nullable()->after('placement_status');
            $table->string('internship_mode', 30)->nullable()->after('eighth_sem_internship_status');

            // Internship & Technical Details (technology_stack already exists)
            $table->string('project_category', 150)->nullable()->after('project_title');

            // Company Details
            $table->text('company_address')->nullable()->after('location');

            // Industry Guide Details
            $table->string('industry_guide_name', 180)->nullable()->after('company_address');
            $table->string('industry_guide_designation', 150)->nullable()->after('industry_guide_name');
            $table->string('industry_guide_mobile', 40)->nullable()->after('industry_guide_designation');
            $table->string('industry_guide_email', 255)->nullable()->after('industry_guide_mobile');

            // HR Details
            $table->string('hr_name', 180)->nullable()->after('industry_guide_email');
            $table->string('hr_contact', 40)->nullable()->after('hr_name');
            $table->string('hr_email', 255)->nullable()->after('hr_contact');

            // Stipend Details (stipend already exists)
            $table->boolean('is_stipend_based')->nullable()->after('end_date');
        });
    }

    public function down(): void
    {
        Schema::table('internship_requests', function (Blueprint $table) {
            $table->dropColumn([
                'counsellor_name',
                'counsellor_email',
                'placement_status',
                'eighth_sem_internship_status',
                'internship_mode',
                'project_category',
                'company_address',
                'industry_guide_name',
                'industry_guide_designation',
                'industry_guide_mobile',
                'industry_guide_email',
                'hr_name',
                'hr_contact',
                'hr_email',
                'is_stipend_based',
            ]);
        });
    }
};
