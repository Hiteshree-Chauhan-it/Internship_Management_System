<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('submissions', function (Blueprint $table) {
            $table->string('work_mode', 20)->default('online')->after('challenges')->index();
            $table->unsignedInteger('revision_number')->default(1)->after('status');
            $table->text('revision_reason')->nullable()->after('revision_number');
            $table->timestamp('revision_requested_at')->nullable()->after('revision_reason');
            $table->foreignId('revision_requested_by')
                ->nullable()
                ->after('revision_requested_at')
                ->constrained('users')
                ->nullOnDelete();
            $table->foreignId('parent_submission_id')
                ->nullable()
                ->after('revision_requested_by')
                ->constrained('submissions')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('submissions', function (Blueprint $table) {
            $table->dropConstrainedForeignId('parent_submission_id');
            $table->dropConstrainedForeignId('revision_requested_by');
            $table->dropColumn([
                'work_mode',
                'revision_number',
                'revision_reason',
                'revision_requested_at',
            ]);
        });
    }
};
