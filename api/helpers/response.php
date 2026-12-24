<?php
declare(strict_types=1);

/**
 * Success: the raw resource is returned (the existing frontend reads the JSON body directly).
 * Error:   { "error": "code", "message": "human text", "fields": { "name": "problem" } }
 */
function json_response(mixed $data, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function json_error(int $status, string $code, string $message, array $fields = []): never
{
    $body = ['error' => $code, 'message' => $message];
    if ($fields) {
        $body['fields'] = $fields;
    }
    json_response($body, $status);
}

function app_log(string $message): void
{
    $file = config('app.log_file');
    $line = '[' . gmdate('Y-m-d H:i:s') . ' UTC] ' . str_replace(["\r", "\n"], ' ', $message) . PHP_EOL;
    @file_put_contents($file, $line, FILE_APPEND | LOCK_EX);
}
