<?php

namespace App\Http\Controllers;

use App\Models\Category;
use App\Models\Comment;
use App\Models\CreatorRequest;
use App\Models\EmailOutbox;
use App\Models\LoginLog;
use App\Models\Province;
use App\Models\Rating;
use App\Models\Recipe;
use App\Models\Report;
use App\Models\User;
use App\Models\Visit;
use App\Support\Narasa;
use App\Support\RecipeCards;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AdminController extends Controller
{
    public function stats(Request $request): JsonResponse
    {
        $today = now()->startOfDay();
        $range = $request->query('range', '7d');
        $series = [];
        if ($range === '12m') {
            $start = now()->startOfMonth()->subMonths(11);
            $map = Visit::where('visited_at', '>=', $start)
                ->selectRaw('SUBSTR(visited_at, 1, 7) as k, COUNT(DISTINCT session_hash) as n')
                ->groupByRaw('SUBSTR(visited_at, 1, 7)')->pluck('n', 'k');
            for ($i = 11; $i >= 0; $i--) {
                $k = now()->startOfMonth()->subMonths($i)->format('Y-m');
                $series[] = ['label' => $k, 'value' => (int) ($map[$k] ?? 0)];
            }
        } else {
            $days = $range === '30d' ? 30 : 7;
            $start = now()->startOfDay()->subDays($days - 1);
            $map = Visit::where('visited_at', '>=', $start)
                ->selectRaw('SUBSTR(visited_at, 1, 10) as k, COUNT(DISTINCT session_hash) as n')
                ->groupByRaw('SUBSTR(visited_at, 1, 10)')->pluck('n', 'k');
            for ($i = $days - 1; $i >= 0; $i--) {
                $k = now()->subDays($i)->toDateString();
                $series[] = ['label' => $k, 'value' => (int) ($map[$k] ?? 0)];
            }
        }

        return $this->ok([
            'total_visitors' => Visit::distinct()->count('session_hash'),
            'visitors_today' => Visit::where('visited_at', '>=', $today)->distinct()->count('session_hash'),
            'online_now' => Visit::where('visited_at', '>=', now()->subMinutes(5))->distinct()->count('session_hash'),
            'logins_today' => LoginLog::where('logged_at', '>=', $today)->distinct()->count('user_id'),
            'total_users' => User::count(),
            'total_recipes' => Recipe::where('status', 'approved')->count(),
            'pending_recipes' => Recipe::where('status', 'pending')->count(),
            'pending_creators' => CreatorRequest::where('status', 'pending')->count(),
            'open_reports' => Report::where('status', 'open')->count(),
            'emails_queued' => EmailOutbox::where('status', 'queued')->count(),
            'series' => $series,
            'top_recipes' => Recipe::where('status', 'approved')->orderByDesc('view_count')->orderByDesc('id')->limit(5)->get(['title', 'slug', 'view_count']),
            'recent_logins' => DB::table('login_logs as l')->join('users as u', 'u.id', '=', 'l.user_id')
                ->orderByDesc('l.id')->limit(6)->get(['u.email', 'u.name', 'l.method', 'l.device_type', 'l.logged_at']),
            'devices' => Visit::where('visited_at', '>=', now()->startOfDay()->subDays(29))
                ->selectRaw('device_type, COUNT(DISTINCT session_hash) as n')
                ->groupBy('device_type')->orderByDesc('n')->get(),
        ]);
    }

    public function recipes(Request $request): JsonResponse
    {
        [$page, $limit, $offset] = $this->pageParams($request, 10);
        $q = RecipeCards::query();
        if (($kw = trim((string) $request->query('q', ''))) !== '') {
            $q->where('r.title', 'like', "%$kw%");
        }
        if ($request->filled('category')) {
            $q->where('r.category_id', (int) $request->query('category'));
        }
        $status = $request->query('status');
        if (in_array($status, ['pending', 'approved', 'rejected'], true)) {
            $q->where('r.status', $status);
        }
        [$items, $total] = RecipeCards::page($q, $status === 'pending' ? 'r.updated_at ASC' : 'r.updated_at DESC', $limit, $offset);

        return $this->ok($this->paged($items, $total, $page, $limit));
    }

    public function approveRecipe(Request $request, Recipe $recipe): JsonResponse
    {
        $recipe->update(['status' => 'approved', 'reject_note' => null, 'published_at' => $recipe->published_at ?? now()]);
        Narasa::notify($recipe->user_id, 'recipe_approved', 'Resep "'.$recipe->title.'" disetujui dan sudah tayang.', $request->user()->id, $recipe->id, '/resep/'.$recipe->slug);

        return $this->ok(['status' => 'approved']);
    }

    public function rejectRecipe(Request $request, Recipe $recipe): JsonResponse
    {
        $v = $request->validate(['note' => 'required|string|max:500']);
        $recipe->update(['status' => 'rejected', 'reject_note' => $v['note']]);
        Narasa::notify($recipe->user_id, 'recipe_rejected', 'Resep "'.$recipe->title.'" ditolak. Catatan admin: '.$v['note'], $request->user()->id, $recipe->id, '/kreator/resep');

        return $this->ok(['status' => 'rejected']);
    }

    public function creatorRequests(Request $request): JsonResponse
    {
        $status = in_array($request->query('status'), ['pending', 'approved', 'rejected'], true) ? $request->query('status') : 'pending';
        $rows = DB::table('creator_requests as cr')->join('users as u', 'u.id', '=', 'cr.user_id')
            ->where('cr.status', $status)->orderBy('cr.created_at')
            ->get(['cr.*', 'u.name', 'u.username', 'u.email']);

        return $this->ok($rows->map(fn ($x) => [
            'id' => (int) $x->id,
            'reason' => $x->reason,
            'sample_link' => $x->sample_link,
            'status' => $x->status,
            'admin_note' => $x->admin_note,
            'created_at' => (string) $x->created_at,
            'user' => ['id' => (int) $x->user_id, 'name' => $x->name, 'username' => $x->username, 'email' => $x->email],
        ]));
    }

    public function decideCreator(Request $request, int $id, string $decision): JsonResponse
    {
        $req = CreatorRequest::where('id', $id)->where('status', 'pending')->first();
        abort_unless($req, 404, 'Pengajuan tidak ditemukan atau sudah diputuskan.');
        $v = $request->validate(['note' => ($decision === 'reject' ? 'required' : 'nullable').'|string|max:500']);
        $note = $v['note'] ?? null;
        $req->update([
            'status' => $decision === 'approve' ? 'approved' : 'rejected',
            'admin_note' => $note,
            'reviewed_by' => $request->user()->id,
            'reviewed_at' => now(),
        ]);
        if ($decision === 'approve') {
            User::where('id', $req->user_id)->where('role', 'member')->update(['role' => 'community']);
            Narasa::notify($req->user_id, 'creator_approved', 'Pengajuan kreator disetujui. Sekarang kamu bisa mengirim resep.', $request->user()->id, null, '/kreator/resep/baru');
        } else {
            Narasa::notify($req->user_id, 'creator_rejected', 'Pengajuan kreator ditolak. Catatan admin: '.$note, $request->user()->id, null, '/pengaturan');
        }

        return $this->ok(['status' => $req->status]);
    }

    public function users(Request $request): JsonResponse
    {
        [$page, $limit, $offset] = $this->pageParams($request, 10);
        $v = $request->validate(['from' => 'nullable|date_format:Y-m-d', 'to' => 'nullable|date_format:Y-m-d']);
        $q = User::query();
        if (($kw = trim((string) $request->query('q', ''))) !== '') {
            $q->where(fn ($w) => $w->where('email', 'like', "%$kw%")->orWhere('name', 'like', "%$kw%")->orWhere('username', 'like', "%$kw%"));
        }
        if (! empty($v['from'])) {
            $q->where('created_at', '>=', $v['from'].' 00:00:00');
        }
        if (! empty($v['to'])) {
            $q->where('created_at', '<=', $v['to'].' 23:59:59');
        }
        $total = (clone $q)->count();
        $items = $q->orderByDesc('id')->limit($limit)->offset($offset)->get()->map(fn ($u) => [
            'id' => $u->id,
            'name' => $u->name,
            'username' => $u->username,
            'email' => $u->email,
            'role' => $u->role,
            'status' => $u->status,
            'created_at' => $u->created_at?->toDateTimeString(),
            'last_login_at' => $u->last_login_at?->toDateTimeString(),
        ])->all();
        $result = $this->paged($items, $total, $page, $limit);
        $result['summary'] = [
            'total' => User::count(),
            'login_today' => LoginLog::where('logged_at', '>=', now()->startOfDay())->distinct()->count('user_id'),
            'new_7d' => User::where('created_at', '>=', now()->startOfDay()->subDays(6))->count(),
        ];

        return $this->ok($result);
    }

    public function user(User $user): JsonResponse
    {
        return $this->ok([
            'id' => $user->id,
            'name' => $user->name,
            'username' => $user->username,
            'email' => $user->email,
            'role' => $user->role,
            'status' => $user->status,
            'bio' => $user->bio,
            'created_at' => $user->created_at?->toDateTimeString(),
            'last_login_at' => $user->last_login_at?->toDateTimeString(),
            'recipes' => $user->recipes()->count(),
            'comments' => Comment::where('user_id', $user->id)->count(),
            'followers' => $user->followers()->count(),
            'logins' => LoginLog::where('user_id', $user->id)->orderByDesc('id')->limit(5)->get(['method', 'device_type', 'logged_at']),
        ]);
    }

    public function userStatus(Request $request, User $user): JsonResponse
    {
        $v = $request->validate(['status' => 'required|in:active,blocked']);
        abort_if((int) $user->id === (int) $request->user()->id, 422, 'Kamu tidak bisa memblokir akunmu sendiri.');
        $user->update(['status' => $v['status']]);

        return $this->ok(['status' => $v['status']]);
    }

    public function destroyUser(Request $request, User $user): JsonResponse
    {
        abort_if((int) $user->id === (int) $request->user()->id, 422, 'Kamu tidak bisa menghapus akunmu sendiri.');
        $user->delete();

        return $this->ok(['deleted' => true]);
    }

    public function comments(Request $request): JsonResponse
    {
        [$page, $limit, $offset] = $this->pageParams($request, 15);
        $q = DB::table('comments as c')->join('users as u', 'u.id', '=', 'c.user_id')->join('recipes as r', 'r.id', '=', 'c.recipe_id');
        if (($kw = trim((string) $request->query('q', ''))) !== '') {
            $q->where('c.body', 'like', "%$kw%");
        }
        $total = (clone $q)->count();
        $items = $q->orderByDesc('c.id')->limit($limit)->offset($offset)
            ->get(['c.id', 'c.body', 'c.image', 'c.created_at', 'c.parent_id', 'u.username', 'u.name', 'r.title', 'r.slug'])->all();

        return $this->ok($this->paged($items, $total, $page, $limit));
    }

    public function ratings(): JsonResponse
    {
        return $this->ok(DB::table('ratings as ra')->join('users as u', 'u.id', '=', 'ra.user_id')->join('recipes as r', 'r.id', '=', 'ra.recipe_id')
            ->orderByDesc('ra.id')->limit(100)->get(['ra.id', 'ra.score', 'ra.created_at', 'u.username', 'r.title', 'r.slug']));
    }

    public function destroyComment(Comment $comment): JsonResponse
    {
        $comment->delete();

        return $this->ok(['deleted' => true]);
    }

    public function destroyRating(Rating $rating): JsonResponse
    {
        $recipe = Recipe::find($rating->recipe_id);
        $rating->delete();
        $recipe?->recalcRating();

        return $this->ok(['deleted' => true]);
    }

    public function reports(Request $request): JsonResponse
    {
        $status = in_array($request->query('status'), ['open', 'resolved', 'dismissed'], true) ? $request->query('status') : 'open';
        $rows = DB::table('reports as rp')->join('users as u', 'u.id', '=', 'rp.reporter_id')
            ->where('rp.status', $status)->orderByDesc('rp.id')->limit(200)->get(['rp.*', 'u.username as reporter']);

        return $this->ok($rows->map(function ($x) {
            $x = (array) $x;
            if ($x['target_type'] === 'recipe') {
                $t = Recipe::find($x['target_id'], ['title', 'slug']);
                $x['target_label'] = $t ? $t->title : '(resep sudah dihapus)';
                $x['target_link'] = $t ? '/resep/'.$t->slug : null;
            } else {
                $t = DB::table('comments as c')->join('recipes as r', 'r.id', '=', 'c.recipe_id')->where('c.id', $x['target_id'])->first(['c.id', 'c.body', 'r.slug']);
                $x['target_label'] = $t ? mb_substr($t->body, 0, 120) : '(komentar sudah dihapus)';
                $x['target_link'] = $t ? '/resep/'.$t->slug.'#komentar-'.$t->id : null;
            }

            return $x;
        }));
    }

    public function reportStatus(Request $request, Report $report): JsonResponse
    {
        $v = $request->validate(['status' => 'required|in:open,resolved,dismissed']);
        $report->update(['status' => $v['status']]);

        return $this->ok(['status' => $v['status']]);
    }

    public function storeCategory(Request $request): JsonResponse
    {
        $v = $request->validate(['name' => 'required|string|max:60|unique:categories,name'], ['name.unique' => 'Kategori sudah ada.']);
        $cat = Category::create(['name' => $v['name'], 'slug' => Narasa::uniqueSlug($v['name'], 'categories')]);

        return $this->ok(['id' => $cat->id]);
    }

    public function updateCategory(Request $request, Category $category): JsonResponse
    {
        $v = $request->validate(['name' => 'required|string|max:60']);
        $category->update(['name' => $v['name']]);

        return $this->ok(['updated' => true]);
    }

    public function destroyCategory(Category $category): JsonResponse
    {
        $category->delete();

        return $this->ok(['deleted' => true]);
    }

    public function provinces(): JsonResponse
    {
        return $this->ok(Province::orderBy('name')->withCount('recipes')->get()->map(fn ($p) => [
            'id' => $p->id,
            'name' => $p->name,
            'is_active' => $p->is_active ? 1 : 0,
            'recipes' => $p->recipes_count,
        ]));
    }

    public function storeProvince(Request $request): JsonResponse
    {
        $v = $request->validate(['name' => 'required|string|max:80|unique:provinces,name'], ['name.unique' => 'Provinsi sudah ada.']);
        $p = Province::create(['name' => $v['name'], 'is_active' => true, 'sort_order' => 0]);

        return $this->ok(['id' => $p->id]);
    }

    public function updateProvince(Request $request, Province $province): JsonResponse
    {
        $v = $request->validate(['name' => 'sometimes|required|string|max:80', 'is_active' => 'sometimes|boolean']);
        abort_if(empty($v), 422, 'Tidak ada perubahan.');
        $province->update($v);

        return $this->ok(['updated' => true]);
    }
}
