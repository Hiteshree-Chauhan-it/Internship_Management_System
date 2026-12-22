<?php

namespace Database\Seeders;

use App\Models\GuideProfile;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function () {
            $defaultPassword = Hash::make(config('internship.demo_password', 'password123'));

            // Base staff accounts required to access and administer the portal.
            // Students, companies, internship requests, projects, weekly tasks,
            // submissions, evaluations, and attendance are all created dynamically.
            User::updateOrCreate(
                ['email' => 'admin@college.edu'],
                [
                    'name' => 'Prof. Vikram Joshi',
                    'password' => $defaultPassword,
                    'role' => User::ROLE_ADMIN,
                    'department' => 'Training & Placement Cell',
                    'phone' => '+91 98200 11223',
                ]
            );

            $guide = User::updateOrCreate(
                ['email' => 'guide@college.edu'],
                [
                    'name' => 'Dr. Meera Kulkarni',
                    'password' => $defaultPassword,
                    'role' => User::ROLE_GUIDE,
                    'department' => 'Computer Engineering',
                    'phone' => '+91 98200 22334',
                ]
            );
            GuideProfile::updateOrCreate(
                ['user_id' => $guide->id],
                [
                    'designation' => 'Associate Professor',
                    'specialization' => 'Web & Cloud Systems',
                    'max_projects' => 5,
                ]
            );

            User::updateOrCreate(
                ['email' => 'hod@college.edu'],
                [
                    'name' => 'Dr. Sunita Deshpande',
                    'password' => $defaultPassword,
                    'role' => User::ROLE_HOD,
                    'department' => 'Computer Engineering',
                    'phone' => '+91 98200 55667',
                ]
            );
        });
    }
}
