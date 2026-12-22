<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Story extends Model
{
    public const BACKGROUNDS = ['terracotta', 'cabai', 'pandan', 'kopi'];

    protected $guarded = [];

    protected function casts(): array
    {
        return ['expires_at' => 'datetime'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** Story yang belum lewat 24 jam. */
    public function scopeActive(Builder $q): Builder
    {
        return $q->where('stories.expires_at', '>', now());
    }
}
