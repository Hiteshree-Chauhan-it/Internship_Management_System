<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('companies', function (Blueprint $table) {
            $table->string('normalized_name', 180)->nullable()->after('name')->index();
            $table->foreignId('canonical_company_id')
                ->nullable()
                ->after('linkedin')
                ->constrained('companies')
                ->nullOnDelete();
        });

        Schema::table('internship_requests', function (Blueprint $table) {
            $table->string('project_title', 255)->nullable()->after('role_title');
            $table->string('offer_letter_name', 255)->nullable()->after('offer_letter_ref');
            $table->unsignedBigInteger('offer_letter_size')->nullable()->after('offer_letter_path');
        });

        // Backfill normalized_name for existing companies without losing any records
        $companies = DB::table('companies')->select('id', 'name')->get();
        foreach ($companies as $company) {
            $normalized = self::normalizeName((string) $company->name);
            DB::table('companies')
                ->where('id', $company->id)
                ->update(['normalized_name' => $normalized]);
        }
    }

    public function down(): void
    {
        Schema::table('internship_requests', function (Blueprint $table) {
            $table->dropColumn(['project_title', 'offer_letter_name', 'offer_letter_size']);
        });

        Schema::table('companies', function (Blueprint $table) {
            $table->dropForeign(['canonical_company_id']);
            $table->dropColumn(['normalized_name', 'canonical_company_id']);
        });
    }

    private static function normalizeName(string $name): string
    {
        $clean = strtolower(trim($name));
        $clean = preg_replace('/\([^)]*\)/', ' ', $clean);
        $clean = preg_replace('/[^a-z0-9\s]/', ' ', $clean);
        $clean = preg_replace('/\b(pvt|private|ltd|limited|inc|llc|llp|corp|corporation|co)\b/', ' ', $clean);
        $clean = preg_replace('/\s+/', ' ', (string) $clean);

        return trim((string) $clean);
    }
};
