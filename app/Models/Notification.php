<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Notification extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'title',
        'message',
        'read_at',
    ];

    protected function casts(): array
    {
        return [
            'read_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function toFrontendArray(): array
    {
        $this->loadMissing('user');

        return [
            'id' => $this->id,
            'userId' => $this->user_id,
            'role' => $this->user?->role,
            'title' => $this->title,
            'message' => $this->message,
            'createdAt' => $this->created_at?->format('Y-m-d h:i A') ?? '',
            'read' => $this->read_at !== null,
        ];
    }
}
