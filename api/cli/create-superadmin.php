<?php
declare(strict_types=1);

/**
 * Create (or promote to) the first superadmin. Command line only: there is deliberately NO web route that can do this.
 *
 *   php api/cli/create-superadmin.php --email=you@example.com --name="Your Name"
 *   (the password is asked for interactively; for scripts set JALIN_SUPERADMIN_PASSWORD instead)
 *   add --promote to turn an EXISTING account into a superadmin without touching its password.
 */
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/helpers/otp.php';
require_once dirname(__DIR__) . '/helpers/user.php';

set_exception_handler(function (Throwable $e): void { fwrite(STDERR, 'Error: ' . $e->getMessage() . PHP_EOL); exit(1); });
function fail(string $m): never { fwrite(STDERR, "Error: $m" . PHP_EOL); exit(1); }

$o = getopt('', ['email:', 'name:', 'promote']);
$email = normalize_email((string) ($o['email'] ?? ''));
if (!is_valid_email($email)) fail('Give a valid --email=you@example.com');
$pdo = db();
$existing = find_user_by_email($email);

if (isset($o['promote'])) {
    if (!$existing) fail('No account with that email. Leave out --promote to create it.');
    $pdo->prepare('UPDATE users SET role_id = ?, status = \'active\', email_verified_at = COALESCE(email_verified_at, NOW()) WHERE id = ?')->execute([role_id_for(ROLE_SUPERADMIN), $existing['id']]);
    echo "Account $email is now a superadmin.\n";
    exit(0);
}
if ($existing) fail('That email already has an account. Use --promote to make it a superadmin.');

$name = clean_text((string) ($o['name'] ?? ''));
if (str_len($name) < 2 || str_len($name) > 40) fail('Give a name of 2 to 40 characters: --name="Your Name"');
$pw = getenv('JALIN_SUPERADMIN_PASSWORD') ?: '';
if ($pw === '') {
    if (DIRECTORY_SEPARATOR === '/' && function_exists('posix_isatty') && posix_isatty(STDIN)) system('stty -echo');
    echo 'Password (min 8 chars, a letter and a number): ';
    $pw = rtrim((string) fgets(STDIN), "\r\n");
    if (DIRECTORY_SEPARATOR === '/' && function_exists('posix_isatty') && posix_isatty(STDIN)) { system('stty echo'); echo "\n"; }
}
if (($p = password_problem($pw)) !== null) fail($p);

$pdo->beginTransaction();
$pdo->prepare('INSERT INTO users (email, password_hash, role_id, email_verified_at) VALUES (?, ?, ?, NOW())')
    ->execute([$email, password_hash($pw, PASSWORD_DEFAULT), role_id_for(ROLE_SUPERADMIN)]);
$uid = (int) $pdo->lastInsertId();
$pdo->prepare('INSERT INTO user_profiles (user_id, display_name) VALUES (?, ?)')->execute([$uid, $name]);
$pdo->prepare('INSERT INTO user_preferences (user_id) VALUES (?)')->execute([$uid]);
$pdo->commit();
echo "Superadmin created: $email\n";
