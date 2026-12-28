<?php

namespace App\Http\Controllers;

use App\Models\UserNotification;
use App\Support\Narasa;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class PageController extends Controller
{
    public function render(Request $request, string $page, string $title, ?string $access = null, array $params = []): Response
    {
        $user = $request->user();
        $path = '/'.ltrim($request->path(), '/');
        $path = $path === '//' ? '/' : $path;

        if ($access === 'guest' && $user) {
            return redirect($user->isAdmin() ? '/admin' : '/');
        }
        if (in_array($access, ['login', 'creator', 'admin'], true) && ! $user) {
            return redirect('/login?next='.rawurlencode($path));
        }
        $status = 200;
        if ($access === 'creator' && ! $user->isCreator()) {
            return redirect('/pengaturan#kreator');
        }
        if ($access === 'admin' && ! $user->isAdmin()) {
            $page = 'forbidden';
            $title = 'Akses ditolak';
            $status = 403;
        }
        if ($page === 'not-found') {
            $status = 404;
        }

        Narasa::logVisit($path, $request->session()->getId(), $request->userAgent());

        $me = $user ? $user->toPublic() + [
            'unread' => UserNotification::where('user_id', $user->id)->where('is_read', false)->count(),
        ] : null;
        $boot = [
            'base' => rtrim($request->getBasePath(), '/'),
            'csrf' => csrf_token(),
            'page' => $page,
            'params' => $params,
            'path' => $path,
            'user' => $me,
        ];

        return response()->view('layout', [
            'boot' => $boot,
            'title' => $title,
            'page' => $page,
            'isAdmin' => str_starts_with($page, 'admin-'),
            'u' => $me,
        ], $status);
    }
}
