<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Pembatas akses API. Pemakaian: ->middleware('role:login'), 'role:creator', atau 'role:admin'.
 */
class EnsureRole
{
    public function handle(Request $request, Closure $next, string $level = 'login'): Response
    {
        $user = $request->user();
        abort_unless($user, 401, 'Silakan masuk terlebih dahulu.');
        if ($level === 'creator') {
            abort_unless($user->isCreator(), 403, 'Fitur ini khusus kreator. Ajukan diri jadi kreator di halaman Pengaturan.');
        }
        if ($level === 'admin') {
            abort_unless($user->isAdmin(), 403, 'Kamu tidak punya akses untuk tindakan ini.');
        }

        return $next($request);
    }
}
