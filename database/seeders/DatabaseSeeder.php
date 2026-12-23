<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function () {
            $defaultPassword = Hash::make('password123');

            // Default HOD Account
            User::updateOrCreate(
                ['email' => 'purviprajapati.it@charusat.ac.in'],
                [
                    'name' => 'Purvi Prajapati',
                    'password' => $defaultPassword,
                    'role' => User::ROLE_HOD,
                    'department' => 'Information Technology',
                ]
            );

            // Default TNP Admin Account
            User::updateOrCreate(
                ['email' => 'hemantyadav.it@charusat.ac.in'],
                [
                    'name' => 'Hemant Yadav',
                    'password' => $defaultPassword,
                    'role' => User::ROLE_ADMIN,
                    'department' => 'Information Technology',
                ]
            );
        });
    }
}
