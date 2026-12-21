<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('student_profiles', function (Blueprint $table) {
            $table->string('batch', 20)->default('2026')->after('semester')->index();
            $table->string('division', 20)->nullable()->after('batch')->index();
        });

        Schema::table('internship_requests', function (Blueprint $table) {
            $table->string('technology_stack', 500)->nullable()->after('role_title');
        });

        Schema::table('projects', function (Blueprint $table) {
            $table->string('technology_stack', 500)->nullable()->after('description');
        });

        Schema::create('technologies', function (Blueprint $table) {
            $table->id();
            $table->string('name', 100)->unique();
            $table->timestamps();
        });

        Schema::create('project_technology', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained('projects')->cascadeOnDelete();
            $table->foreignId('technology_id')->constrained('technologies')->cascadeOnDelete();
            $table->timestamps();

            $table->unique(['project_id', 'technology_id']);
            $table->index('technology_id');
        });

        // Seed standard technologies and link existing projects based on description/title keywords
        $defaultTechs = [
            'React.js', 'Laravel', 'PHP', 'MySQL', 'Node.js',
            'Java', 'Python', 'MERN Stack', 'Machine Learning',
            'Data Science', 'Cloud Computing', 'Embedded C',
        ];

        $techIds = [];
        foreach ($defaultTechs as $name) {
            $existing = DB::table('technologies')->where('name', $name)->first();
            $techIds[$name] = $existing ? $existing->id : DB::table('technologies')->insertGetId([
                'name' => $name,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

        $projects = DB::table('projects')->get();
        foreach ($projects as $project) {
            $req = DB::table('internship_requests')->where('id', $project->internship_request_id)->first();
            $text = strtolower(($project->title ?? '') . ' ' . ($project->description ?? '') . ' ' . ($req->description ?? '') . ' ' . ($req->role_title ?? ''));

            $matched = [];
            if (str_contains($text, 'react')) $matched[] = 'React.js';
            if (str_contains($text, 'laravel')) $matched[] = 'Laravel';
            if (str_contains($text, 'php')) $matched[] = 'PHP';
            if (str_contains($text, 'mysql')) $matched[] = 'MySQL';
            if (str_contains($text, 'node')) $matched[] = 'Node.js';
            if (str_contains($text, 'java')) $matched[] = 'Java';
            if (str_contains($text, 'python')) $matched[] = 'Python';
            if (str_contains($text, 'cloud')) $matched[] = 'Cloud Computing';
            if (str_contains($text, 'analytics') || str_contains($text, 'data')) $matched[] = 'Data Science';
            if (str_contains($text, 'embedded') || str_contains($text, 'firmware')) $matched[] = 'Embedded C';

            if (empty($matched)) {
                $matched = ['React.js', 'Laravel', 'MySQL'];
            }

            $matched = array_values(array_unique($matched));
            DB::table('projects')->where('id', $project->id)->update([
                'technology_stack' => implode(', ', $matched),
            ]);

            foreach ($matched as $techName) {
                $tid = $techIds[$techName] ?? null;
                if ($tid) {
                    DB::table('project_technology')->insertOrIgnore([
                        'project_id' => $project->id,
                        'technology_id' => $tid,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                }
            }
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('project_technology');
        Schema::dropIfExists('technologies');

        Schema::table('projects', function (Blueprint $table) {
            $table->dropColumn('technology_stack');
        });

        Schema::table('internship_requests', function (Blueprint $table) {
            $table->dropColumn('technology_stack');
        });

        Schema::table('student_profiles', function (Blueprint $table) {
            $table->dropColumn(['batch', 'division']);
        });
    }
};
