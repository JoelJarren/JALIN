<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/helpers/otp.php';
require_once dirname(__DIR__) . '/helpers/rate_limit.php';
require_once dirname(__DIR__) . '/helpers/user.php';

/**
 * POST /auth/reset-password.php   { email, code, password }
 * Sets a new password. Every existing session of that account stops working (the session carries a password fingerprint).
 */
require_method('POST');
$in = json_body();
$email = normalize_email(field_string($in, 'email') ?? '');
$code  = preg_replace('/\s+/', '', field_string($in, 'code') ?? '') ?? '';
$pw    = field_string($in, 'password') ?? '';

$errors = [];
if (!is_valid_email($email)) $errors['email'] = 'Enter a valid email address.';
if ($code === '') $errors['code'] = 'Enter the 6-digit code from your email.';
if (($p = password_problem($pw)) !== null) $errors['password'] = $p;
if ($errors) json_error(422, 'validation_failed', 'Please check the highlighted fields.', $errors);

throttle('reset_ip', client_ip(), 30, 900);

$user = find_user_by_email($email);
if (!$user || $user['status'] !== 'active') otp_error('invalid');

$result = otp_check('reset', (int) $user['id'], $code);
if ($result !== 'ok') otp_error($result);

$uid = (int) $user['id'];
$pdo = db();
$pdo->beginTransaction();
// Receiving the code proves mailbox ownership, so an unverified account becomes verified too.
$pdo->prepare('UPDATE users SET password_hash = ?, email_verified_at = COALESCE(email_verified_at, NOW()) WHERE id = ?')
    ->execute([password_hash($pw, PASSWORD_DEFAULT), $uid]);
$pdo->prepare('UPDATE password_reset_tokens SET consumed_at = NOW() WHERE user_id = ? AND consumed_at IS NULL')->execute([$uid]);
$pdo->commit();
throttle_clear('login_fail_email', $email);
json_response(['ok' => true, 'message' => 'Your password has been changed. You can log in now.']);
