<?php
declare(strict_types=1);

require_once __DIR__ . '/env.php';

return [
    'env'          => env('APP_ENV', 'local'),
    'debug'        => filter_var(env('APP_DEBUG', 'false'), FILTER_VALIDATE_BOOLEAN),
    'url'          => rtrim((string) env('APP_URL', 'http://localhost/jalin'), '/'),
    'secret'       => (string) env('APP_SECRET', ''),
    'cors_origins' => array_values(array_filter(array_map('trim', explode(',', (string) env('CORS_ORIGINS', ''))))),
    'session_name' => env('SESSION_NAME', 'JALINSESSID'),
    // true (default): new accounts must enter the 6-digit code emailed to them before they can log in.
    // false: accounts are active immediately (use this only while SMTP is not set up yet, or for a private site).
    'require_verification' => filter_var(env('REQUIRE_EMAIL_VERIFICATION', 'true'), FILTER_VALIDATE_BOOLEAN),
    // Session lifetimes (seconds). "Remember me" uses the long one.
    'session_ttl'          => 60 * 60 * 8,
    'session_ttl_remember' => 60 * 60 * 24 * 30,
    'log_file'     => dirname(__DIR__, 2) . '/storage/logs/app.log',
    // Translation API settings (for English ↔ Indonesian translator)
    // Empty configuration disables translation with a clear 503 response; no fake translations are returned.
    'translation_api_key' => env('TRANSLATION_API_KEY', ''),
    'translation_api_url' => env('TRANSLATION_API_URL', ''),
];
