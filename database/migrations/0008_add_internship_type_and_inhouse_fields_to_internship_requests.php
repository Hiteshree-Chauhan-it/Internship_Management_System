<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('internship_requests', function (Blueprint $table) {
            $table->string('internship_type', 30)->default('only_internship')->after('student_id')->index();
            $table->foreignId('faculty_id')->nullable()->after('company_id')->constrained('users')->nullOnDelete();
            $table->string('course_name', 180)->nullable()->after('faculty_id');
            $table->string('package_ctc', 100)->nullable()->after('stipend');

            $table->string('company_name', 180)->nullable()->change();
            $table->string('location', 180)->nullable()->change();
            $table->string('offer_letter_ref', 255)->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('internship_requests', function (Blueprint $table) {
            $table->dropForeign(['faculty_id']);
            $table->dropColumn(['internship_type', 'faculty_id', 'course_name', 'package_ctc']);

            $table->string('company_name', 180)->nullable(false)->change();
            $table->string('location', 180)->nullable(false)->change();
            $table->string('offer_letter_ref', 255)->nullable(false)->change();
        });
    }
};
