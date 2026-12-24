<?php
declare(strict_types=1);

/**
 * Shared start-up for every endpoint:  require_once __DIR__ . '/../bootstrap.php';
 * Sets JSON headers, CORS, error handling, and gives access to config(), db(), start_session(), request helpers.
 */

const JALIN_API_ROOT = __DIR__;

require_once __DIR__ . '/config/env.php';

function config(string $path, mixed $default = null): mixed
{
    static $cache = [];
    [$file, $key] = array_pad(explode('.', $path, 2), 2, null);
    if (!isset($cache[$file])) {
        $f = JALIN_API_ROOT . '/config/' . $file . '.php';
        $cache[$file] = is_file($f) ? require $f : [];
    }
    return $key === null ? $cache[$file] : ($cache[$file][$key] ?? $default);
}

require_once __DIR__ . '/helpers/response.php';
require_once __DIR__ . '/helpers/validation.php';

date_default_timezone_set('UTC');
mb_internal_encoding('UTF-8');
ini_set('display_errors', '0');
ini_set('log_errors', '1');
error_reporting(E_ALL);

set_exception_handler(function (Throwable $e): void {
    app_log(get_class($e) . ': ' . $e->getMessage() . ' @ ' . basename($e->getFile()) . ':' . $e->getLine());
    if (headers_sent()) return;
    json_error(500, 'server_error', config('app.debug') ? $e->getMessage() : 'Something went wrong on our side. Please try again.');
});
set_error_handler(function (int $no, string $msg, string $file, int $line): bool {
    if (!(error_reporting() & $no)) return false;
    throw new ErrorException($msg, 0, $no, $file, $line);
});

/* ---------- Security headers ---------- */
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');
header('Referrer-Policy: same-origin');

/* ---------- Request helpers ---------- */

function is_https(): bool
{
    return (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
}

function client_ip(): string
{
    return (string) ($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0');
}

function request_origin_ok(): bool
{
    $origin = $_SERVER['HTTP_ORIGIN'] ?? null;
    if ($origin === null) {
        $ref = $_SERVER['HTTP_REFERER'] ?? null;
        if ($ref === null) return true;                 // non-browser client: it has no ambient cookie to abuse
        $origin = (parse_url($ref, PHP_URL_SCHEME) ?? '') . '://' . (parse_url($ref, PHP_URL_HOST) ?? '')
            . (($p = parse_url($ref, PHP_URL_PORT)) ? ':' . $p : '');
    }
    $host = $_SERVER['HTTP_HOST'] ?? '';
    $scheme = is_https() ? 'https' : 'http';
    if (strcasecmp($origin, $scheme . '://' . $host) === 0) return true;
    return in_array($origin, config('app.cors_origins', []), true);
}

/* CORS: same-origin needs nothing. Listed origins get credentialed access. */
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '' && in_array($origin, config('app.cors_origins', []), true)) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Access-Control-Allow-Credentials: true');
    header('Access-Control-Allow-Headers: Content-Type, Accept');
    header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
    header('Vary: Origin');
}
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

/**
 * Call at the top of each endpoint: require_method('GET') or require_method('POST').
 * State-changing requests must be same-origin (or an allowed origin) and send JSON (CSRF defence together with SameSite cookies).
 */
function require_method(string ...$allowed): void
{
    $m = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    if (!in_array($m, $allowed, true)) {
        header('Allow: ' . implode(', ', $allowed));
        json_error(405, 'method_not_allowed', 'This endpoint does not accept ' . $m . ' requests.');
    }
    if (!in_array($m, ['GET', 'HEAD'], true)) {
        if (!request_origin_ok()) {
            json_error(403, 'bad_origin', 'This request came from an origin that is not allowed.');
        }
        $type = strtolower($_SERVER['CONTENT_TYPE'] ?? '');
        if (!str_starts_with($type, 'application/json')) {
            json_error(415, 'json_required', 'Send the request body as application/json.');
        }
    }
}

/** Decoded JSON body (max 1 MB; avatar photos arrive as small data URLs). Returns [] for an empty body. */
function json_body(int $maxBytes = 1048576): array
{
    $raw = file_get_contents('php://input', false, null, 0, $maxBytes + 1);
    if ($raw === false || $raw === '') return [];
    if (strlen($raw) > $maxBytes) json_error(413, 'payload_too_large', 'That request is too large.');
    $data = json_decode($raw, true);
    if (!is_array($data)) json_error(400, 'invalid_json', 'The request body is not valid JSON.');
    return $data;
}

/* ---------- Database ---------- */

function db(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        $c = config('database');
        $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=%s', $c['host'], $c['port'], $c['name'], $c['charset']);
        try {
            $pdo = new PDO($dsn, $c['user'], $c['pass'], [
                PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES   => false,
                PDO::ATTR_STRINGIFY_FETCHES  => false,
                PDO::MYSQL_ATTR_INIT_COMMAND => "SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci, time_zone = '+00:00'",
            ]);
        } catch (PDOException $e) {
            app_log('DB connection failed: ' . $e->getMessage());
            json_error(503, 'database_unavailable', config('app.debug')
                ? 'Database connection failed: ' . $e->getMessage()
                : 'The service is temporarily unavailable.');
        }
    }
    return $pdo;
}

/* ---------- Session (used by auth + middleware from Phase 2) ---------- */

function start_session(?int $lifetime = null): void
{
    if (session_status() === PHP_SESSION_ACTIVE) return;
    $lifetime ??= (int) config('app.session_ttl');
    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    ini_set('session.gc_maxlifetime', (string) max($lifetime, (int) config('app.session_ttl_remember')));
    session_name((string) config('app.session_name'));
    session_set_cookie_params([
        'lifetime' => 0,                // set to the remember-me lifetime at login
        'path'     => '/',
        'secure'   => is_https(),
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_start();
}
