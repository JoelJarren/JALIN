<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }

$config = require dirname(__DIR__) . '/config/database.php';
try {
    $dsn = "mysql:host={$config['host']};port={$config['port']};dbname={$config['name']};charset=utf8mb4";
    $pdo = new PDO($dsn, $config['user'], $config['pass'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_TIMEOUT => 4,
    ]);
    $column = $pdo->query("SHOW COLUMNS FROM user_activities LIKE 'type'")->fetch(PDO::FETCH_ASSOC);
    if (!$column || !preg_match('/^enum\((.*)\)$/i', $column['Type'], $match)) {
        throw new RuntimeException('The activity type column is missing or is not an enum.');
    }
    preg_match_all("/'((?:[^'\\\\]|\\\\.)*)'/", $match[1], $values);
    $known = ['course_enrolled','lesson_started','lesson_completed','module_completed','course_completed',
        'password_changed','translator_typed','translator_searched','translator_played','translator_saved'];
    if (array_diff($values[1], $known)) throw new RuntimeException('The database has additional activity types. Review the SQL migration before applying it.');
    $sql = file_get_contents(dirname(__DIR__, 2) . '/database/migrate_v3_translator_history.sql');
    $pdo->exec($sql);
    echo "Translator history migration applied.\n";
} catch (Throwable $e) {
    fwrite(STDERR, get_class($e) === RuntimeException::class ? $e->getMessage() . "\n" : "Could not apply the migration. Check the database connection and permissions.\n");
    exit(1);
}
