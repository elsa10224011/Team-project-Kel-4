<?php

namespace App\Http\Controllers;

use App\Models\Category;
use App\Models\Comment;
use App\Models\Province;
use App\Models\Rating;
use App\Models\Recipe;
use App\Models\RecipeIngredient;
use App\Models\RecipeStep;
use App\Models\RecipeTool;
use App\Models\Report;
use App\Models\User;
use App\Support\Narasa;
use App\Support\RecipeCards;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class RecipeController extends Controller
{
    private function canSee(Recipe $recipe, ?User $user): bool
    {
        return $recipe->status === 'approved'
            || ($user && ($user->isAdmin() || (int) $user->id === (int) $recipe->user_id));
    }

    private function hasTried(int $userId, int $recipeId): bool
    {
        return DB::table('recipe_tries')->where('user_id', $userId)->where('recipe_id', $recipeId)->exists();
    }

    private function ownOrAdmin(Recipe $recipe, User $user): void
    {
        abort_unless($user->isAdmin() || (int) $user->id === (int) $recipe->user_id, 403, 'Kamu hanya bisa mengubah resep milikmu.');
    }

    public function categories(): JsonResponse
    {
        return $this->ok(Category::orderBy('name')->get(['id', 'name', 'slug']));
    }

    public function categorySummary(): JsonResponse
    {
        $rows = DB::table('categories as c')
            ->leftJoin('recipes as r', function ($j) {
                $j->on('r.category_id', '=', 'c.id')->where('r.status', '=', 'approved');
            })
            ->groupBy('c.id', 'c.name', 'c.slug')
            ->orderBy('c.name')
            ->get(['c.id', 'c.name', 'c.slug', DB::raw('COUNT(r.id) as total')]);

        return $this->ok($rows);
    }

    public function provinces(): JsonResponse
    {
        return $this->ok(Province::where('is_active', true)->orderBy('name')->get(['id', 'name']));
    }

    public function index(Request $request): JsonResponse
    {
        [$page, $limit, $offset] = $this->pageParams($request);
        $q = RecipeCards::query()->where('r.status', 'approved');
        if (($kw = trim((string) $request->query('q', ''))) !== '') {
            $q->where(fn ($w) => $w->where('r.title', 'like', "%$kw%")->orWhere('r.description', 'like', "%$kw%"));
        }
        if ($request->filled('category')) {
            $q->where('r.category_id', (int) $request->query('category'));
        }
        if ($request->filled('province')) {
            $q->where('r.province_id', (int) $request->query('province'));
        }
        $order = $request->query('sort') === 'popular'
            ? 'r.view_count DESC, r.avg_rating DESC, r.id DESC'
            : 'r.published_at DESC, r.id DESC';
        [$items, $total] = RecipeCards::page($q, $order, $limit, $offset);

        return $this->ok($this->paged($items, $total, $page, $limit));
    }

    public function feed(Request $request): JsonResponse
    {
        [$page, $limit, $offset] = $this->pageParams($request);
        $q = RecipeCards::query()->where('r.status', 'approved')
            ->whereIn('r.user_id', DB::table('follows')->select('following_id')->where('follower_id', $request->user()->id));
        [$items, $total] = RecipeCards::page($q, 'r.published_at DESC, r.id DESC', $limit, $offset);

        return $this->ok($this->paged($items, $total, $page, $limit));
    }

    public function show(Request $request, string $slug): JsonResponse
    {
        $recipe = Recipe::where('slug', $slug)->first();
        $me = $request->user();
        abort_unless($recipe && $this->canSee($recipe, $me), 404, 'Resep tidak ditemukan.');

        $key = 'viewed_'.$recipe->id;
        if ($recipe->status === 'approved' && ! $request->session()->has($key)) {
            $recipe->increment('view_count');
            $request->session()->put($key, true);
        }

        $out = RecipeCards::card(RecipeCards::query()->where('r.id', $recipe->id)->first());
        $out['description'] = $recipe->description;
        $out['servings'] = $recipe->servings;
        $out['category_id'] = $recipe->category_id;
        $out['province_id'] = $recipe->province_id;
        $out['ingredients'] = $recipe->ingredients()->get(['id', 'name', 'quantity', 'unit']);
        $out['tools'] = $recipe->tools()->get(['id', 'name']);
        $out['steps'] = $recipe->steps()->get()->map(fn ($s) => [
            'step_no' => $s->step_no,
            'instruction' => $s->instruction,
            'image' => $s->image ? asset($s->image) : null,
        ]);
        $out['tried_count'] = DB::table('recipe_tries')->where('recipe_id', $recipe->id)->count();
        $author = $recipe->author;
        $out['author']['followers'] = $author->followers()->count();
        $out['me'] = [
            'saved' => $me ? $me->savedRecipes()->where('recipes.id', $recipe->id)->exists() : false,
            'liked' => $me ? DB::table('recipe_likes')->where('user_id', $me->id)->where('recipe_id', $recipe->id)->exists() : false,
            'tried' => $me ? $this->hasTried($me->id, $recipe->id) : false,
            'rating' => $me ? (int) (Rating::where('user_id', $me->id)->where('recipe_id', $recipe->id)->value('score') ?? 0) : 0,
            'following' => $me ? $me->following()->where('users.id', $author->id)->exists() : false,
            'is_owner' => $me && (int) $me->id === (int) $recipe->user_id,
        ];
        $out['next'] = RecipeCards::query()
            ->where('r.status', 'approved')
            ->where('r.id', '<>', $recipe->id)
            ->orderByRaw('CASE WHEN r.category_id = ? THEN 0 ELSE 1 END', [(int) $recipe->category_id])
            ->orderByDesc('r.view_count')
            ->limit(4)
            ->get()
            ->map(fn ($r) => RecipeCards::card($r));

        return $this->ok($out);
    }

    public function edit(Request $request, Recipe $recipe): JsonResponse
    {
        $this->ownOrAdmin($recipe, $request->user());

        return $this->ok([
            'id' => $recipe->id,
            'title' => $recipe->title,
            'description' => $recipe->description,
            'category_id' => $recipe->category_id,
            'province_id' => $recipe->province_id,
            'servings' => $recipe->servings,
            'cook_time_min' => $recipe->cook_time_min,
            'difficulty' => $recipe->difficulty,
            'status' => $recipe->status,
            'cover' => $recipe->cover_image ? asset($recipe->cover_image) : null,
            'ingredients' => $recipe->ingredients()->get(['name', 'quantity', 'unit']),
            'tools' => $recipe->tools()->pluck('name'),
            'steps' => $recipe->steps()->get()->map(fn ($s) => [
                'step_no' => $s->step_no,
                'instruction' => $s->instruction,
                'image' => $s->image ? asset($s->image) : null,
            ]),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        return $this->ok($this->save($request, null));
    }

    public function update(Request $request, Recipe $recipe): JsonResponse
    {
        $this->ownOrAdmin($recipe, $request->user());

        return $this->ok($this->save($request, $recipe));
    }

    private function save(Request $request, ?Recipe $recipe): array
    {
        $user = $request->user();
        $v = $request->validate([
            'title' => 'required|string|max:150',
            'description' => 'nullable|string|max:3000',
            'category_id' => 'nullable|integer|exists:categories,id',
            'province_id' => 'nullable|integer|exists:provinces,id',
            'servings' => 'nullable|integer|min:1|max:100',
            'cook_time_min' => 'nullable|integer|min:1|max:2000',
            'difficulty' => 'nullable|in:mudah,sedang,sulit',
            'cover' => 'nullable|image|mimes:jpg,jpeg,png,webp|max:5120',
            'step_images.*' => 'nullable|image|mimes:jpg,jpeg,png,webp|max:5120',
            'ingredients' => 'required|string',
            'tools' => 'nullable|string',
            'steps' => 'required|string',
        ]);

        $ingredients = collect(json_decode($v['ingredients'], true) ?: [])
            ->filter(fn ($i) => is_array($i) && trim((string) ($i['name'] ?? '')) !== '')->values();
        $tools = collect(json_decode($v['tools'] ?? '[]', true) ?: [])
            ->map(fn ($t) => trim((string) $t))->filter()->values();
        $steps = collect(json_decode($v['steps'], true) ?: [])
            ->filter(fn ($s) => is_array($s) && trim((string) ($s['instruction'] ?? '')) !== '')->values();
        abort_if($ingredients->isEmpty(), 422, 'Tambahkan minimal satu bahan.');
        abort_if($steps->isEmpty(), 422, 'Tambahkan minimal satu langkah memasak.');

        $isAdmin = $user->isAdmin();
        $data = [
            'title' => $v['title'],
            'description' => $v['description'] ?? null,
            'category_id' => $v['category_id'] ?? null,
            'province_id' => $v['province_id'] ?? null,
            'servings' => $v['servings'] ?? null,
            'cook_time_min' => $v['cook_time_min'] ?? null,
            'difficulty' => $v['difficulty'] ?? 'sedang',
            // Resep kreator selalu kembali ke antrean verifikasi setelah diubah. Resep buatan admin langsung terbit.
            'status' => $isAdmin ? 'approved' : 'pending',
            'reject_note' => null,
        ];
        if ($cover = Narasa::storeImage($request->file('cover'))) {
            $data['cover_image'] = $cover;
        }
        $stepFiles = $request->file('step_images', []);

        $recipe = DB::transaction(function () use ($recipe, $data, $user, $isAdmin, $ingredients, $tools, $steps, $stepFiles) {
            $oldImages = [];
            if ($recipe) {
                if ($isAdmin) {
                    $data['published_at'] = $recipe->published_at ?? now();
                } else {
                    $data['published_at'] = null;
                }
                $oldImages = $recipe->steps()->pluck('image', 'step_no')->all();
                $recipe->update($data);
                RecipeIngredient::where('recipe_id', $recipe->id)->delete();
                RecipeTool::where('recipe_id', $recipe->id)->delete();
                RecipeStep::where('recipe_id', $recipe->id)->delete();
            } else {
                $recipe = Recipe::create($data + [
                    'user_id' => $user->id,
                    'slug' => Narasa::uniqueSlug($data['title'], 'recipes'),
                    'published_at' => $isAdmin ? now() : null,
                ]);
            }
            foreach ($ingredients as $n => $i) {
                $recipe->ingredients()->create([
                    'name' => mb_substr(trim((string) $i['name']), 0, 150),
                    'quantity' => mb_substr(trim((string) ($i['quantity'] ?? '')), 0, 40),
                    'unit' => mb_substr(trim((string) ($i['unit'] ?? '')), 0, 40),
                    'sort_order' => $n,
                ]);
            }
            foreach ($tools as $n => $t) {
                $recipe->tools()->create(['name' => mb_substr($t, 0, 150), 'sort_order' => $n]);
            }
            foreach ($steps as $n => $s) {
                $idx = isset($s['upload_index']) ? (int) $s['upload_index'] : -1;
                $img = Narasa::storeImage($stepFiles[$idx] ?? null);
                if (! $img && ! empty($s['keep_image_from'])) {
                    $img = $oldImages[(int) $s['keep_image_from']] ?? null;
                }
                $recipe->steps()->create([
                    'step_no' => $n + 1,
                    'instruction' => mb_substr(trim((string) $s['instruction']), 0, 3000),
                    'image' => $img,
                ]);
            }

            return $recipe;
        });

        return ['id' => $recipe->id, 'slug' => $recipe->slug, 'status' => $recipe->status];
    }

    public function destroy(Request $request, Recipe $recipe): JsonResponse
    {
        $this->ownOrAdmin($recipe, $request->user());
        $recipe->delete();

        return $this->ok(['deleted' => true]);
    }

    public function mine(Request $request): JsonResponse
    {
        return $this->ok(RecipeCards::query()->where('r.user_id', $request->user()->id)
            ->orderByDesc('r.updated_at')->get()->map(fn ($r) => RecipeCards::card($r)));
    }

    public function bookmark(Request $request, Recipe $recipe): JsonResponse
    {
        $request->user()->savedRecipes()->syncWithoutDetaching([$recipe->id]);

        return $this->ok(['saved' => true]);
    }

    public function unsave(Request $request, Recipe $recipe): JsonResponse
    {
        $request->user()->savedRecipes()->detach($recipe->id);

        return $this->ok(['saved' => false]);
    }

    public function like(Request $request, Recipe $recipe): JsonResponse
    {
        $uid = $request->user()->id;
        if (! DB::table('recipe_likes')->where('user_id', $uid)->where('recipe_id', $recipe->id)->exists()) {
            DB::table('recipe_likes')->insert(['user_id' => $uid, 'recipe_id' => $recipe->id, 'created_at' => now(), 'updated_at' => now()]);
        }

        return $this->ok(['liked' => true, 'likes' => $this->syncLikes($recipe)]);
    }

    public function unlike(Request $request, Recipe $recipe): JsonResponse
    {
        DB::table('recipe_likes')->where('user_id', $request->user()->id)->where('recipe_id', $recipe->id)->delete();

        return $this->ok(['liked' => false, 'likes' => $this->syncLikes($recipe)]);
    }

    private function syncLikes(Recipe $recipe): int
    {
        $count = DB::table('recipe_likes')->where('recipe_id', $recipe->id)->count();
        $recipe->forceFill(['like_count' => $count])->save();

        return $count;
    }

    public function tried(Request $request, Recipe $recipe): JsonResponse
    {
        abort_unless($recipe->status === 'approved', 422, 'Resep ini belum terbit.');
        $uid = $request->user()->id;
        if (! $this->hasTried($uid, $recipe->id)) {
            DB::table('recipe_tries')->insert(['user_id' => $uid, 'recipe_id' => $recipe->id, 'created_at' => now(), 'updated_at' => now()]);
        }

        return $this->ok(['tried' => true, 'tried_count' => DB::table('recipe_tries')->where('recipe_id', $recipe->id)->count()]);
    }

    public function rate(Request $request, Recipe $recipe): JsonResponse
    {
        abort_unless($recipe->status === 'approved', 422, 'Resep ini belum terbit.');
        abort_unless($this->hasTried($request->user()->id, $recipe->id), 403, 'Tandai "Saya sudah mencoba" dulu sebelum memberi rating.');
        $v = $request->validate(['score' => 'required|integer|between:1,5']);
        Rating::updateOrCreate(
            ['user_id' => $request->user()->id, 'recipe_id' => $recipe->id],
            ['score' => $v['score']]
        );
        $recipe->recalcRating();

        return $this->ok(['score' => (int) $v['score'], 'rating' => round($recipe->avg_rating, 1), 'rating_count' => $recipe->rating_count]);
    }

    private function commentOut(object $c): array
    {
        return [
            'id' => (int) $c->id,
            'parent_id' => $c->parent_id !== null ? (int) $c->parent_id : null,
            'body' => (string) $c->body,
            'image' => $c->image ? asset($c->image) : null,
            'created_at' => (string) $c->created_at,
            'is_author' => (int) $c->recipe_owner === (int) $c->user_id,
            'user' => [
                'id' => (int) $c->user_id,
                'name' => $c->name,
                'username' => $c->username,
                'avatar' => $c->avatar ? asset($c->avatar) : null,
            ],
        ];
    }

    private function commentQuery()
    {
        return DB::table('comments as c')->join('users as u', 'u.id', '=', 'c.user_id')
            ->join('recipes as r', 'r.id', '=', 'c.recipe_id')
            ->select('c.*', 'u.name', 'u.username', 'u.avatar', 'r.user_id as recipe_owner');
    }

    public function comments(Request $request, Recipe $recipe): JsonResponse
    {
        abort_unless($this->canSee($recipe, $request->user()), 404, 'Resep tidak ditemukan.');

        return $this->ok($this->commentQuery()->where('c.recipe_id', $recipe->id)
            ->orderBy('c.created_at')->orderBy('c.id')->get()->map(fn ($c) => $this->commentOut($c)));
    }

    public function comment(Request $request, Recipe $recipe): JsonResponse
    {
        abort_unless($recipe->status === 'approved', 422, 'Resep ini belum terbit.');
        $v = $request->validate([
            'body' => 'nullable|string|max:2000',
            'parent_id' => 'nullable|integer',
            'image' => 'nullable|image|mimes:jpg,jpeg,png,webp|max:5120',
        ]);
        $user = $request->user();
        $parent = null;
        $parentId = $v['parent_id'] ?? null;
        $isOwner = (int) $user->id === (int) $recipe->user_id;
        // Komentar hanya dari yang sudah mencoba resep. Pemilik resep tetap boleh membalas komentar di resepnya.
        abort_unless(($isOwner && $parentId) || $this->hasTried($user->id, $recipe->id), 403,
            'Tandai "Saya sudah mencoba" dulu. Komentar dan rating dibuka setelah kamu mencoba resep ini.');
        $body = trim((string) ($v['body'] ?? ''));
        abort_if($body === '' && ! $request->hasFile('image'), 422, 'Tulis komentar atau lampirkan foto hasil masakanmu.');
        if ($parentId) {
            $parent = Comment::where('id', $parentId)->where('recipe_id', $recipe->id)->first();
            abort_unless($parent, 422, 'Komentar yang dibalas tidak ditemukan.');
            // Balasan hanya satu tingkat agar percakapan tetap mudah dibaca.
            $parentId = $parent->parent_id ?: $parent->id;
        }
        $comment = Comment::create([
            'user_id' => $user->id,
            'recipe_id' => $recipe->id,
            'parent_id' => $parentId,
            'body' => $body,
            'image' => Narasa::storeImage($request->file('image')),
        ]);
        $link = '/resep/'.$recipe->slug.'#komentar-'.$comment->id;
        Narasa::notify($recipe->user_id, 'comment', $user->name.' mengomentari resep "'.$recipe->title.'".', $user->id, $recipe->id, $link);
        if ($parent && (int) $parent->user_id !== (int) $recipe->user_id) {
            Narasa::notify($parent->user_id, 'reply', $user->name.' membalas komentarmu di "'.$recipe->title.'".', $user->id, $recipe->id, $link);
        }

        return $this->ok($this->commentOut($this->commentQuery()->where('c.id', $comment->id)->first()));
    }

    public function updateComment(Request $request, Comment $comment): JsonResponse
    {
        abort_unless((int) $comment->user_id === (int) $request->user()->id, 404, 'Komentar tidak ditemukan.');
        $v = $request->validate(['body' => 'required|string|max:2000']);
        $comment->update(['body' => trim($v['body'])]);

        return $this->ok(['updated' => true]);
    }

    public function destroyComment(Request $request, Comment $comment): JsonResponse
    {
        $user = $request->user();
        abort_unless((int) $comment->user_id === (int) $user->id || $user->isAdmin(), 404, 'Komentar tidak ditemukan.');
        $comment->delete();

        return $this->ok(['deleted' => true]);
    }

    public function myComments(Request $request): JsonResponse
    {
        $rows = DB::table('comments as c')->join('recipes as r', 'r.id', '=', 'c.recipe_id')
            ->where('c.user_id', $request->user()->id)
            ->orderByDesc('c.created_at')->orderByDesc('c.id')->limit(200)
            ->get(['c.id', 'c.body', 'c.image', 'c.created_at', 'c.parent_id', 'r.title', 'r.slug']);

        return $this->ok($rows->map(fn ($c) => [
            'id' => (int) $c->id,
            'body' => $c->body,
            'created_at' => (string) $c->created_at,
            'is_reply' => $c->parent_id !== null,
            'image' => $c->image ? asset($c->image) : null,
            'recipe' => ['title' => $c->title, 'slug' => $c->slug],
        ]));
    }

    public function report(Request $request): JsonResponse
    {
        $v = $request->validate([
            'target_type' => 'required|in:recipe,comment',
            'target_id' => 'required|integer',
            'reason' => 'required|string|max:500',
        ]);
        $table = $v['target_type'] === 'recipe' ? 'recipes' : 'comments';
        abort_unless(DB::table($table)->where('id', $v['target_id'])->exists(), 404, 'Konten yang dilaporkan tidak ditemukan.');
        Report::create($v + ['reporter_id' => $request->user()->id, 'status' => 'open']);

        return $this->ok(['reported' => true]);
    }
}
