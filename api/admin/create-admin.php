<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/middleware/admin.php';
require_once dirname(__DIR__) . '/helpers/user.php';
require_once dirname(__DIR__) . '/helpers/rate_limit.php';

/**
 * POST /admin/create-admin.php   { name, email, password }   Needs admin.create (superadmin only).
 * Creates an ACTIVE, already-verified account with the Admin role (the superadmin vouches for the address).
 */
require_method('POST');
$me = require_permission('admin.create');
$in = json_body();
$name = clean_text(field_string($in, 'name') ?? '');
$email = normalize_email(field_string($in, 'email') ?? '');
$pw = field_string($in, 'password') ?? '';
$errors = [];
if (str_len($name) < 2 || str_len($name) > 40) $errors['name'] = 'Enter a name (2 to 40 characters).';
elseif (preg_match('/[<>]/', $name)) $errors['name'] = 'Names cannot contain < or >.';
if (!is_valid_email($email)) $errors['email'] = 'Enter a valid email address.';
if (($p = password_problem($pw)) !== null) $errors['password'] = $p;
if ($errors) json_error(422, 'validation_failed', 'Please check the highlighted fields.', $errors);
throttle('create_admin', 'user:' . $me['id'], 20, 3600);
if (find_user_by_email($email)) json_error(409, 'email_taken', 'An account with this email already exists. Use "change role" to promote it.');

$pdo = db();
$pdo->beginTransaction();
try {
    $pdo->prepare('INSERT INTO users (email, password_hash, role_id, email_verified_at) VALUES (?, ?, ?, NOW())')
        ->execute([$email, password_hash($pw, PASSWORD_DEFAULT), role_id_for(ROLE_ADMIN)]);
    $uid = (int) $pdo->lastInsertId();
    $pdo->prepare('INSERT INTO user_profiles (user_id, display_name) VALUES (?, ?)')->execute([$uid, $name]);
    $pdo->prepare('INSERT INTO user_preferences (user_id) VALUES (?)')->execute([$uid]);
    $pdo->commit();
} catch (PDOException $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    if ($e->getCode() === '23000') json_error(409, 'email_taken', 'An account with this email already exists.');
    throw $e;
}
app_log("Admin account $uid created by user {$me['id']}");
json_response(['ok' => true, 'userId' => $uid], 201);
