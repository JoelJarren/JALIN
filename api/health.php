<?php
declare(strict_types=1);
require_once __DIR__ . '/bootstrap.php';
require_method('GET');

// Quick check that PHP, extensions and MariaDB are talking. Details only shown when APP_DEBUG=true.
$ext = [];
foreach (['pdo_mysql', 'mbstring', 'gd', 'openssl', 'json', 'fileinfo'] as $e) $ext[$e] = extension_loaded($e);

$out = ['ok' => true, 'php' => PHP_VERSION, 'extensions' => $ext];
try {
    $row = db()->query('SELECT VERSION() AS v, DATABASE() AS d')->fetch();
    $tables = (int) db()->query("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE()")->fetchColumn();
    $out['database'] = ['connected' => true, 'name' => $row['d'], 'version' => $row['v'], 'tables' => $tables];
} catch (Throwable $e) {
    $out['ok'] = false;
}
$out['secret_configured'] = strlen(config('app.secret')) >= 32;
$mail = config('mail');
$out['mail'] = [
    'driver'     => $mail['driver'],
    'configured' => $mail['driver'] === 'log' || ($mail['host'] !== '' && filter_var($mail['from'], FILTER_VALIDATE_EMAIL) !== false),
    'warning'    => $mail['driver'] === 'log' ? 'MAIL_DRIVER=log writes emails to a file instead of sending them (development only)' : null,
];
$out['ok'] = $out['ok'] && !in_array(false, $ext, true);

if (!config('app.debug')) {
    $out = ['ok' => $out['ok']];
}
json_response($out, $out['ok'] ? 200 : 503);
