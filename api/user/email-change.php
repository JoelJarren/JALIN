<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/middleware/auth.php';
require_once dirname(__DIR__) . '/helpers/rate_limit.php';
require_once dirname(__DIR__) . '/helpers/user.php';

/** POST /user/email-change.php { email } Updates the signed-in user's email immediately. */
require_method('POST');
$u = require_auth();
$email = normalize_email(field_string(json_body(), 'email') ?? '');
if (!is_valid_email($email)) json_error(422, 'validation_failed', 'Enter a valid email address.');
if (strcasecmp($email, $u['email']) === 0) json_error(422, 'validation_failed', 'That is already your email address.');
throttle('email_change', 'user:' . $u['id'], 5, 3600);
if (find_user_by_email($email)) json_error(409, 'email_taken', 'That email address is already in use.');

$pdo = db();
try {
    $pdo->beginTransaction();
    // A previous pending verification request must not later override this immediate change.
    $pdo->prepare('UPDATE email_change_requests SET consumed_at = NOW() WHERE user_id = ? AND consumed_at IS NULL')->execute([$u['id']]);
    $pdo->prepare('UPDATE users SET email = ? WHERE id = ?')->execute([$email, $u['id']]);
    $pdo->commit();
} catch (PDOException $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    if ($e->getCode() === '23000') json_error(409, 'email_taken', 'That email address is already in use.');
    throw $e;
} catch (Throwable $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    throw $e;
}

json_response(user_payload((int) $u['id']));
