<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('guide_profiles', function (Blueprint $table) {
            $table->string('department', 120)->nullable()->after('user_id');
        });

        // Backfill existing guide_profiles.department from users.department
        DB::table('guide_profiles')
            ->join('users', 'guide_profiles.user_id', '=', 'users.id')
            ->whereNull('guide_profiles.department')
            ->update(['guide_profiles.department' => DB::raw('users.department')]);
    }

    public function down(): void
    {
        Schema::table('guide_profiles', function (Blueprint $table) {
            $table->dropColumn('department');
        });
    }
};
