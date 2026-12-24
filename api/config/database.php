<?php
declare(strict_types=1);

require_once __DIR__ . '/env.php';

return [
    'host'    => env('DB_HOST', '127.0.0.1'),
    'port'    => (int) env('DB_PORT', '3306'),
    'name'    => env('DB_NAME', 'jalin_db'),
    'user'    => env('DB_USER', 'root'),
    'pass'    => env('DB_PASS', ''),
    'charset' => 'utf8mb4',
];
