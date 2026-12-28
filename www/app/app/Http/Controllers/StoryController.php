<?php

namespace App\Http\Controllers;

use App\Models\Story;
use App\Models\User;
use App\Support\Narasa;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class StoryController extends Controller
{
    private function active(int $id): Story
    {
        $story = Story::active()->find($id);
        abort_unless($story, 404, 'Story sudah tidak tersedia. Story hilang 24 jam setelah dibuat.');

        return $story;
    }

    private function storyLink(Story $story): string
    {
        return '/?story='.rawurlencode((string) User::whereKey($story->user_id)->value('username'));
    }

    /** Baris story: punya sendiri dulu, lalu yang belum dilihat, lalu akun yang diikuti. */
    public function tray(Request $request): JsonResponse
    {
        $meId = (int) $request->user()->id;
        $rows = DB::table('stories as s')
            ->join('users as u', function ($j) {
                $j->on('u.id', '=', 's.user_id')->where('u.status', '=', 'active');
            })
            ->leftJoin('story_views as v', function ($j) use ($meId) {
                $j->on('v.story_id', '=', 's.id')->where('v.user_id', '=', $meId);
            })
            ->leftJoin('follows as f', function ($j) use ($meId) {
                $j->on('f.following_id', '=', 'u.id')->where('f.follower_id', '=', $meId);
            })
            ->where('s.expires_at', '>', now())
            ->groupBy('u.id', 'u.name', 'u.username', 'u.avatar', 'u.role')
            ->get([
                'u.id', 'u.name', 'u.username', 'u.avatar', 'u.role',
                DB::raw('COUNT(s.id) as total'),
                DB::raw('MAX(s.created_at) as latest'),
                DB::raw('SUM(CASE WHEN v.id IS NULL THEN 1 ELSE 0 END) as unseen'),
                DB::raw('MAX(CASE WHEN f.id IS NULL THEN 0 ELSE 1 END) as followed'),
            ]);

        $items = $rows->map(fn ($x) => [
            'user' => [
                'id' => (int) $x->id,
                'name' => $x->name,
                'username' => $x->username,
                'avatar' => $x->avatar ? asset($x->avatar) : null,
                'role' => $x->role,
            ],
            'total' => (int) $x->total,
            'unseen' => (int) $x->unseen,
            'latest' => (string) $x->latest,
            'followed' => (bool) $x->followed,
            'is_me' => (int) $x->id === $meId,
        ])->sort(fn ($a, $b) => [$b['is_me'], $b['unseen'] > 0, $b['followed'], $b['latest']] <=> [$a['is_me'], $a['unseen'] > 0, $a['followed'], $a['latest']])
            ->values();

        return $this->ok($items);
    }

    public function ofUser(Request $request, string $username): JsonResponse
    {
        $me = $request->user();
        $user = User::where('username', $username)->where('status', 'active')->first();
        abort_unless($user, 404, 'Pengguna tidak ditemukan.');
        $isOwner = (int) $user->id === (int) $me->id;

        $stories = Story::active()->where('user_id', $user->id)->orderBy('created_at')->orderBy('id')->get();
        $ids = $stories->pluck('id');
        $likes = DB::table('story_likes')->whereIn('story_id', $ids)->selectRaw('story_id, COUNT(*) as n')->groupBy('story_id')->pluck('n', 'story_id');
        $liked = DB::table('story_likes')->whereIn('story_id', $ids)->where('user_id', $me->id)->pluck('story_id')->map(fn ($v) => (int) $v)->flip();
        $seen = DB::table('story_views')->whereIn('story_id', $ids)->where('user_id', $me->id)->pluck('story_id')->map(fn ($v) => (int) $v)->flip();
        $views = DB::table('story_views')->whereIn('story_id', $ids)->where('user_id', '<>', $user->id)->selectRaw('story_id, COUNT(*) as n')->groupBy('story_id')->pluck('n', 'story_id');
        $comments = DB::table('story_comments')->whereIn('story_id', $ids)->selectRaw('story_id, COUNT(*) as n')->groupBy('story_id')->pluck('n', 'story_id');

        return $this->ok([
            'user' => $user->toPublic(),
            'is_owner' => $isOwner,
            'stories' => $stories->map(fn ($s) => [
                'id' => $s->id,
                'type' => $s->type,
                'image' => $s->image ? asset($s->image) : null,
                'caption' => $s->caption,
                'bg' => $s->bg,
                'created_at' => $s->created_at?->toDateTimeString(),
                'likes' => (int) ($likes[$s->id] ?? 0),
                'liked' => $liked->has($s->id),
                'seen' => $seen->has($s->id),
                // Jumlah penonton dan komentar hanya untuk pemilik story, seperti status WhatsApp.
                'views' => $isOwner ? (int) ($views[$s->id] ?? 0) : null,
                'comments' => $isOwner ? (int) ($comments[$s->id] ?? 0) : null,
            ])->values(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $v = $request->validate([
            'type' => 'required|in:image,text',
            'caption' => 'nullable|string|max:300',
            'image' => 'required_if:type,image|nullable|image|mimes:jpg,jpeg,png,webp|max:5120',
            'bg' => 'nullable|in:'.implode(',', Story::BACKGROUNDS),
        ], [
            'image.required_if' => 'Pilih foto untuk story.',
        ]);
        if ($v['type'] === 'text') {
            abort_if(trim((string) ($v['caption'] ?? '')) === '', 422, 'Tulis isi story.');
        }
        $story = Story::create([
            'user_id' => $request->user()->id,
            'type' => $v['type'],
            'image' => $v['type'] === 'image' ? Narasa::storeImage($request->file('image')) : null,
            'caption' => ($v['caption'] ?? null) ?: null,
            'bg' => $v['type'] === 'text' ? ($v['bg'] ?? 'terracotta') : null,
            'expires_at' => now()->addDay(),
        ]);

        return $this->ok(['id' => $story->id]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $me = $request->user();
        $story = Story::find($id);
        abort_unless($story && ((int) $story->user_id === (int) $me->id || $me->isAdmin()), 404, 'Story tidak ditemukan.');
        $story->delete();

        return $this->ok(['deleted' => true]);
    }

    public function view(Request $request, int $id): JsonResponse
    {
        $story = $this->active($id);
        $uid = $request->user()->id;
        if (! DB::table('story_views')->where('story_id', $story->id)->where('user_id', $uid)->exists()) {
            DB::table('story_views')->insert(['story_id' => $story->id, 'user_id' => $uid, 'created_at' => now(), 'updated_at' => now()]);
        }

        return $this->ok(['seen' => true]);
    }

    public function like(Request $request, int $id): JsonResponse
    {
        $story = $this->active($id);
        $me = $request->user();
        if (! DB::table('story_likes')->where('story_id', $story->id)->where('user_id', $me->id)->exists()) {
            DB::table('story_likes')->insert(['story_id' => $story->id, 'user_id' => $me->id, 'created_at' => now(), 'updated_at' => now()]);
            Narasa::notify($story->user_id, 'story_like', $me->name.' menyukai story-mu.', $me->id, null, $this->storyLink($story));
        }

        return $this->ok(['liked' => true, 'likes' => DB::table('story_likes')->where('story_id', $story->id)->count()]);
    }

    public function unlike(Request $request, int $id): JsonResponse
    {
        $story = $this->active($id);
        DB::table('story_likes')->where('story_id', $story->id)->where('user_id', $request->user()->id)->delete();

        return $this->ok(['liked' => false, 'likes' => DB::table('story_likes')->where('story_id', $story->id)->count()]);
    }

    public function comments(Request $request, int $id): JsonResponse
    {
        $story = $this->active($id);
        $me = $request->user();
        $q = DB::table('story_comments as c')->join('users as u', 'u.id', '=', 'c.user_id')->where('c.story_id', $story->id);
        if ((int) $story->user_id !== (int) $me->id) {
            $q->where('c.user_id', $me->id);
        }

        return $this->ok($q->orderBy('c.id')->get(['c.id', 'c.body', 'c.created_at', 'u.id as uid', 'u.name', 'u.username', 'u.avatar'])
            ->map(fn ($c) => [
                'id' => (int) $c->id,
                'body' => $c->body,
                'created_at' => (string) $c->created_at,
                'user' => ['id' => (int) $c->uid, 'name' => $c->name, 'username' => $c->username, 'avatar' => $c->avatar ? asset($c->avatar) : null],
            ]));
    }

    public function comment(Request $request, int $id): JsonResponse
    {
        $story = $this->active($id);
        $me = $request->user();
        $v = $request->validate(['body' => 'required|string|max:500']);
        $id = DB::table('story_comments')->insertGetId([
            'story_id' => $story->id, 'user_id' => $me->id, 'body' => trim($v['body']), 'created_at' => now(), 'updated_at' => now(),
        ]);
        Narasa::notify($story->user_id, 'story_comment', $me->name.' mengomentari story-mu: "'.Str::limit($v['body'], 80).'"', $me->id, null, $this->storyLink($story));

        return $this->ok(['id' => $id, 'body' => trim($v['body']), 'created_at' => now()->toDateTimeString(), 'user' => $me->toPublic()]);
    }

    public function activity(Request $request, int $id): JsonResponse
    {
        $story = $this->active($id);
        $me = $request->user();
        abort_unless((int) $story->user_id === (int) $me->id, 403, 'Hanya pemilik story yang bisa melihat aktivitasnya.');
        $liked = DB::table('story_likes')->where('story_id', $story->id)->pluck('user_id')->map(fn ($v) => (int) $v)->flip();
        $viewers = DB::table('story_views as v')->join('users as u', 'u.id', '=', 'v.user_id')
            ->where('v.story_id', $story->id)->where('v.user_id', '<>', $me->id)->orderByDesc('v.id')
            ->get(['u.id', 'u.name', 'u.username', 'u.avatar', 'v.created_at']);

        return $this->ok($viewers->map(fn ($x) => [
            'id' => (int) $x->id,
            'name' => $x->name,
            'username' => $x->username,
            'avatar' => $x->avatar ? asset($x->avatar) : null,
            'seen_at' => (string) $x->created_at,
            'liked' => $liked->has((int) $x->id),
        ]));
    }
}
