<?php

namespace App\Http\Controllers;

use App\Models\MealPlan;
use App\Models\MealPlanCheck;
use App\Models\Recipe;
use App\Models\RecipeIngredient;
use App\Models\RecipeTool;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PlannerController extends Controller
{
    private const MEAL_TIMES = 'nullable|in:sarapan,siang,malam';

    private function own(Request $request, int $id): MealPlan
    {
        $plan = MealPlan::where('id', $id)->where('user_id', $request->user()->id)->first();
        abort_unless($plan, 404, 'Menu tidak ditemukan.');

        return $plan;
    }

    public function index(Request $request): JsonResponse
    {
        $v = $request->validate([
            'from' => 'nullable|date_format:Y-m-d',
            'to' => 'nullable|date_format:Y-m-d',
        ]);
        $from = $v['from'] ?? now()->toDateString();
        $to = $v['to'] ?? now()->addDays(6)->toDateString();
        $rows = DB::table('meal_plans as m')
            ->join('recipes as r', 'r.id', '=', 'm.recipe_id')
            ->where('m.user_id', $request->user()->id)
            ->whereBetween('m.plan_date', [$from, $to])
            ->orderBy('m.plan_date')
            ->orderByRaw("CASE m.meal_time WHEN 'sarapan' THEN 1 WHEN 'siang' THEN 2 WHEN 'malam' THEN 3 ELSE 4 END")
            ->orderBy('m.id')
            ->select([
                'm.id', 'm.plan_date', 'm.meal_time', 'r.id as recipe_id', 'r.slug', 'r.title', 'r.cover_image', 'r.cook_time_min',
                DB::raw('(SELECT COUNT(*) FROM recipe_ingredients i WHERE i.recipe_id = r.id) + (SELECT COUNT(*) FROM recipe_tools t WHERE t.recipe_id = r.id) AS total_items'),
                DB::raw('(SELECT COUNT(*) FROM meal_plan_checks c WHERE c.meal_plan_id = m.id) AS checked_items'),
            ])
            ->get();

        return $this->ok($rows->map(fn ($m) => [
            'id' => (int) $m->id,
            'date' => substr((string) $m->plan_date, 0, 10),
            'meal_time' => $m->meal_time ?? '',
            'checked' => (int) $m->checked_items,
            'total' => (int) $m->total_items,
            'recipe' => [
                'id' => (int) $m->recipe_id,
                'slug' => $m->slug,
                'title' => $m->title,
                'cover' => $m->cover_image ? asset($m->cover_image) : null,
                'cook_time' => $m->cook_time_min !== null ? (int) $m->cook_time_min : null,
            ],
        ]));
    }

    public function store(Request $request): JsonResponse
    {
        $v = $request->validate([
            'recipe_id' => 'required|integer',
            'date' => 'required|date_format:Y-m-d',
            'meal_time' => self::MEAL_TIMES,
        ]);
        abort_unless(Recipe::where('id', $v['recipe_id'])->where('status', 'approved')->exists(), 422, 'Resep tidak ditemukan.');
        $plan = MealPlan::create([
            'user_id' => $request->user()->id,
            'recipe_id' => $v['recipe_id'],
            'plan_date' => $v['date'],
            'meal_time' => ($v['meal_time'] ?? null) ?: null,
        ]);

        return $this->ok(['id' => $plan->id]);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $plan = $this->own($request, $id);
        $v = $request->validate(['date' => 'required|date_format:Y-m-d', 'meal_time' => self::MEAL_TIMES]);
        $plan->update(['plan_date' => $v['date'], 'meal_time' => ($v['meal_time'] ?? null) ?: null]);

        return $this->ok(['updated' => true]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $this->own($request, $id)->delete();

        return $this->ok(['deleted' => true]);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $plan = $this->own($request, $id);
        $recipe = Recipe::find($plan->recipe_id, ['id', 'slug', 'title']);
        $checked = MealPlanCheck::where('meal_plan_id', $plan->id)->get()
            ->map(fn ($c) => $c->item_type.':'.$c->item_id)->values();

        return $this->ok([
            'id' => $plan->id,
            'date' => substr((string) $plan->plan_date, 0, 10),
            'meal_time' => $plan->meal_time ?? '',
            'recipe' => $recipe,
            'checked' => $checked,
        ]);
    }

    public function check(Request $request, int $id): JsonResponse
    {
        $plan = $this->own($request, $id);
        $v = $request->validate([
            'item_type' => 'required|in:ingredient,tool',
            'item_id' => 'required|integer',
            'checked' => 'required|boolean',
        ]);
        $model = $v['item_type'] === 'ingredient' ? RecipeIngredient::class : RecipeTool::class;
        abort_unless($model::where('id', $v['item_id'])->where('recipe_id', $plan->recipe_id)->exists(), 422, 'Item tidak ada di resep ini.');
        $keys = ['meal_plan_id' => $plan->id, 'item_type' => $v['item_type'], 'item_id' => $v['item_id']];
        if ($v['checked']) {
            MealPlanCheck::firstOrCreate($keys);
        } else {
            MealPlanCheck::where($keys)->delete();
        }

        return $this->ok(['checked' => (bool) $v['checked']]);
    }
}
