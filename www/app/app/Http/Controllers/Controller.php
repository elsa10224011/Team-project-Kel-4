<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

abstract class Controller
{
    /** Semua respons API memakai bentuk { data, error }. */
    protected function ok(mixed $data): JsonResponse
    {
        return response()->json(['data' => $data, 'error' => null]);
    }

    /** @return array{0:int,1:int,2:int} [page, limit, offset] */
    protected function pageParams(Request $request, int $default = 12): array
    {
        $page = max(1, (int) $request->query('page', 1));
        $limit = min(50, max(1, (int) $request->query('limit', $default)));

        return [$page, $limit, ($page - 1) * $limit];
    }

    protected function paged(array $items, int $total, int $page, int $limit): array
    {
        return [
            'items' => $items,
            'page' => $page,
            'limit' => $limit,
            'total' => $total,
            'pages' => (int) max(1, ceil($total / $limit)),
        ];
    }
}
