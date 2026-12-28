<?php

namespace App\Http\Controllers;

use App\Models\CreatorRequest;
use App\Models\LoginLog;
use App\Models\User;
use App\Models\UserNotification;
use App\Support\Narasa;
use App\Support\RecipeCards;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\Rule;

class AccountController extends Controller
{
    public static function meData(User $u): array
    {
        $out = $u->toPublic();
        $out['email'] = $u->email;
        $out['email_notify'] = array_merge(
            array_fill_keys(array_keys(Narasa::NOTIF_TYPES), true),
            $u->email_notify ?? []
        );
        $out['unread'] = UserNotification::where('user_id', $u->id)->where('is_read', false)->count();
        $req = CreatorRequest::where('user_id', $u->id)->latest('id')->first(['status', 'admin_note', 'created_at']);
        $out['creator_request'] = $req ? [
            'status' => $req->status,
            'admin_note' => $req->admin_note,
            'created_at' => $req->created_at?->toDateTimeString(),
        ] : null;

        return $out;
    }

    private function startSession(Request $request, User $user): void
    {
        Auth::login($user);
        $request->session()->regenerate();
        $user->forceFill(['last_login_at' => now()])->save();
        LoginLog::create([
            'user_id' => $user->id,
            'method' => 'Email',
            'device_type' => Narasa::deviceType($request->userAgent()),
            'logged_at' => now(),
        ]);
    }

    public function register(Request $request): JsonResponse
    {
        $request->merge([
            'username' => strtolower(trim((string) $request->input('username'))),
            'email' => strtolower(trim((string) $request->input('email'))),
        ]);
        $v = $request->validate([
            'name' => 'required|string|max:100',
            'username' => ['required', 'regex:/^[a-z0-9_.]{3,40}$/', 'unique:users,username'],
            'email' => 'required|email|max:190|unique:users,email',
            'password' => 'required|string|min:8',
        ], [
            'username.regex' => 'Username 3 sampai 40 karakter: huruf kecil, angka, titik, atau garis bawah.',
            'username.unique' => 'Username sudah dipakai.',
            'email.unique' => 'Email sudah terdaftar. Silakan masuk.',
        ]);
        $user = User::create($v + ['role' => 'member', 'status' => 'active', 'email_notify' => []]);
        $this->startSession($request, $user);

        return $this->ok(['user' => self::meData($user), 'csrf' => csrf_token()]);
    }

    public function login(Request $request): JsonResponse
    {
        $v = $request->validate(['email' => 'required|email', 'password' => 'required|string']);
        $key = 'login:'.$request->ip();
        abort_if(RateLimiter::tooManyAttempts($key, 5), 429, 'Terlalu banyak percobaan. Coba lagi 15 menit lagi.');

        $user = User::where('email', strtolower(trim($v['email'])))->first();
        if (! $user || ! Hash::check($v['password'], $user->password)) {
            RateLimiter::hit($key, 900);
            abort(422, 'Email atau password salah.');
        }
        abort_if($user->status === 'blocked', 403, 'Akun ini diblokir admin.');
        RateLimiter::clear($key);
        $this->startSession($request, $user);

        return $this->ok(['user' => self::meData($user), 'csrf' => csrf_token()]);
    }

    public function logout(Request $request): JsonResponse
    {
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return $this->ok(['logged_out' => true, 'csrf' => csrf_token()]);
    }

    public function me(Request $request): JsonResponse
    {
        return $this->ok($request->user() ? self::meData($request->user()) : null);
    }

    // Ubah profil (multipart agar bisa sekaligus upload avatar).
    public function updateMe(Request $request): JsonResponse
    {
        $user = $request->user();
        $v = $request->validate([
            'name' => 'required|string|max:100',
            'bio' => 'nullable|string|max:300',
            'avatar' => 'nullable|image|mimes:jpg,jpeg,png,webp|max:2048',
            'email_notify' => 'nullable|string',
        ]);
        $data = ['name' => $v['name'], 'bio' => $v['bio'] ?? null];
        if ($avatar = Narasa::storeImage($request->file('avatar'))) {
            $data['avatar'] = $avatar;
        }
        if (isset($v['email_notify'])) {
            $prefs = json_decode($v['email_notify'], true);
            if (is_array($prefs)) {
                $data['email_notify'] = collect(Narasa::NOTIF_TYPES)->map(fn ($_, $k) => ! empty($prefs[$k]))->all();
            }
        }
        $user->update($data);

        return $this->ok(self::meData($user->fresh()));
    }

    public function password(Request $request): JsonResponse
    {
        $user = $request->user();
        $v = $request->validate(['current' => 'required|string', 'password' => 'required|string|min:8']);
        abort_unless(Hash::check($v['current'], $user->password), 422, 'Password lama salah.');
        $user->update(['password' => $v['password']]);

        return $this->ok(['updated' => true]);
    }

    public function creatorRequest(Request $request): JsonResponse
    {
        $req = CreatorRequest::where('user_id', $request->user()->id)->latest('id')->first();

        return $this->ok($req ? [
            'id' => $req->id,
            'reason' => $req->reason,
            'sample_link' => $req->sample_link,
            'status' => $req->status,
            'admin_note' => $req->admin_note,
            'created_at' => $req->created_at?->toDateTimeString(),
        ] : null);
    }

    public function submitCreatorRequest(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_unless($user->role === 'member', 422, 'Akunmu sudah bisa membagikan resep.');
        abort_if(CreatorRequest::where('user_id', $user->id)->where('status', 'pending')->exists(), 422, 'Pengajuanmu masih menunggu keputusan admin.');
        $v = $request->validate([
            'reason' => 'required|string|max:1000',
            'sample_link' => 'nullable|url|max:255',
        ], ['sample_link.url' => 'Tautan contoh masakan harus berupa URL lengkap, misalnya https://...']);
        CreatorRequest::create([
            'user_id' => $user->id,
            'reason' => $v['reason'],
            'sample_link' => $v['sample_link'] ?? null,
            'status' => 'pending',
        ]);

        return $this->ok(['status' => 'pending']);
    }

    /** Query daftar pengguna beserta jumlah pengikut, resep, dan status mengikuti. */
    private function userListQuery(int $meId)
    {
        return User::query()
            ->where('status', 'active')
            ->withCount(['followers', 'recipes as approved_recipes_count' => fn ($q) => $q->where('status', 'approved')])
            ->withExists(['followers as is_followed' => fn ($q) => $q->where('follower_id', $meId)]);
    }

    private function userListItem(User $u, int $meId): array
    {
        return $u->toPublic() + [
            'followers' => (int) $u->followers_count,
            'recipes' => (int) $u->approved_recipes_count,
            'following' => (bool) $u->is_followed,
            'is_me' => (int) $u->id === $meId,
        ];
    }

    public function users(Request $request): JsonResponse
    {
        $meId = (int) $request->user()->id;
        [$page, $limit, $offset] = $this->pageParams($request, 24);
        $q = $this->userListQuery($meId);
        if (($kw = trim((string) $request->query('q', ''))) !== '') {
            $q->where(fn ($w) => $w->where('name', 'like', "%$kw%")->orWhere('username', 'like', "%$kw%"));
        }
        if ($request->query('tab') === 'following') {
            $q->whereIn('users.id', DB::table('follows')->select('following_id')->where('follower_id', $meId));
        }
        $total = (clone $q)->count();
        $items = $q->orderByDesc('approved_recipes_count')->orderByDesc('followers_count')->orderBy('name')
            ->limit($limit)->offset($offset)->get()->map(fn ($u) => $this->userListItem($u, $meId))->all();

        return $this->ok($this->paged($items, $total, $page, $limit));
    }

    public function featured(Request $request): JsonResponse
    {
        $meId = (int) ($request->user()?->id ?? 0);
        $items = $this->userListQuery($meId)
            ->whereIn('role', ['community', 'admin'])
            ->whereHas('recipes', fn ($q) => $q->where('status', 'approved'))
            ->orderByDesc('approved_recipes_count')->orderByDesc('followers_count')
            ->limit(4)->get()->map(fn ($u) => $this->userListItem($u, $meId));

        return $this->ok($items->values());
    }

    public function profile(Request $request, string $username): JsonResponse
    {
        $u = User::where('username', $username)->where('status', 'active')->first();
        abort_unless($u, 404, 'Pengguna tidak ditemukan.');
        $me = $request->user();

        return $this->ok($u->toPublic() + [
            'followers' => $u->followers()->count(),
            'following_count' => $u->following()->count(),
            'recipes_count' => $u->recipes()->where('status', 'approved')->count(),
            'following' => $me ? $me->following()->where('users.id', $u->id)->exists() : false,
            'is_me' => $me && (int) $me->id === (int) $u->id,
            'joined' => $u->created_at?->toDateTimeString(),
        ]);
    }

    public function profileRecipes(Request $request, string $username, string $tab): JsonResponse
    {
        $u = User::where('username', $username)->first();
        abort_unless($u, 404, 'Pengguna tidak ditemukan.');
        [$page, $limit, $offset] = $this->pageParams($request);
        $q = RecipeCards::query()->where('r.status', 'approved');
        if ($tab === 'saved') {
            $q->whereIn('r.id', DB::table('saved_recipes')->select('recipe_id')->where('user_id', $u->id));
        } else {
            $q->where('r.user_id', $u->id);
        }
        [$items, $total] = RecipeCards::page($q, 'r.published_at DESC, r.id DESC', $limit, $offset);

        return $this->ok($this->paged($items, $total, $page, $limit));
    }

    public function follow(Request $request, User $user): JsonResponse
    {
        $me = $request->user();
        abort_if((int) $me->id === (int) $user->id, 422, 'Kamu tidak bisa mengikuti diri sendiri.');
        abort_unless($user->status === 'active', 404, 'Pengguna tidak ditemukan.');
        if (! $me->following()->where('users.id', $user->id)->exists()) {
            $me->following()->attach($user->id);
            Narasa::notify($user->id, 'follow', $me->name.' (@'.$me->username.') mulai mengikutimu.', $me->id, null, '/u/'.$me->username);
        }

        return $this->ok(['following' => true, 'followers' => $user->followers()->count()]);
    }

    public function unfollow(Request $request, User $user): JsonResponse
    {
        $request->user()->following()->detach($user->id);

        return $this->ok(['following' => false, 'followers' => $user->followers()->count()]);
    }

    public function notifications(Request $request): JsonResponse
    {
        $rows = UserNotification::where('user_id', $request->user()->id)->latest('id')->limit(100)->get();

        return $this->ok($rows->map(fn ($n) => [
            'id' => $n->id,
            'type' => $n->type,
            'message' => $n->message,
            'link' => $n->link,
            'is_read' => $n->is_read ? 1 : 0,
            'created_at' => $n->created_at?->toDateTimeString(),
        ]));
    }

    public function readNotifications(Request $request): JsonResponse
    {
        $uid = $request->user()->id;
        $q = UserNotification::where('user_id', $uid);
        if ($request->filled('id')) {
            $q->where('id', (int) $request->input('id'));
        }
        $q->update(['is_read' => true]);

        return $this->ok(['unread' => UserNotification::where('user_id', $uid)->where('is_read', false)->count()]);
    }
}
