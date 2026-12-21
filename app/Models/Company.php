<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Company extends Model
{
    use HasFactory;

    protected $fillable = [
        'name',
        'normalized_name',
        'location',
        'industry',
        'hr_contact',
        'website',
        'linkedin',
        'canonical_company_id',
    ];

    protected static function booted(): void
    {
        static::saving(function (Company $company) {
            $company->normalized_name = self::normalizeName((string) $company->name);
        });
    }

    public static function normalizeName(string $name): string
    {
        $clean = strtolower(trim($name));
        $clean = preg_replace('/\([^)]*\)/', ' ', $clean);
        $clean = preg_replace('/[^a-z0-9\s]/', ' ', (string) $clean);
        $clean = preg_replace('/\b(pvt|private|ltd|limited|inc|llc|llp|corp|corporation|co)\b/', ' ', (string) $clean);
        $clean = preg_replace('/\s+/', ' ', (string) $clean);

        return trim((string) $clean);
    }

    public static function extractAcronym(string $name): string
    {
        if (preg_match('/\(([A-Za-z0-9]{2,12})\)/', $name, $matches)) {
            return strtolower($matches[1]);
        }

        $words = preg_split('/\s+/', self::normalizeName($name)) ?: [];
        $stop = ['of', 'and', 'for', 'the', 'in', 'on', 'at'];
        $letters = '';
        foreach ($words as $w) {
            if ($w !== '' && ! in_array($w, $stop, true)) {
                $letters .= $w[0];
            }
        }

        return strlen($letters) >= 2 ? $letters : '';
    }

    public function canonicalCompany(): BelongsTo
    {
        return $this->belongsTo(Company::class, 'canonical_company_id');
    }

    public function aliases(): HasMany
    {
        return $this->hasMany(Company::class, 'canonical_company_id');
    }

    public function internshipRequests(): HasMany
    {
        return $this->hasMany(InternshipRequest::class);
    }

    public function projects(): HasMany
    {
        return $this->hasMany(Project::class);
    }

    public function toFrontendArray(): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'normalizedName' => $this->normalized_name,
            'location' => $this->location,
            'industry' => $this->industry,
            'hrContact' => $this->hr_contact,
            'website' => $this->website,
            'linkedin' => $this->linkedin,
            'canonicalCompanyId' => $this->canonical_company_id,
        ];
    }
}
