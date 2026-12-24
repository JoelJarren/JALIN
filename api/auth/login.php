<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/helpers/otp.php';
require_once dirname(__DIR__) . '/helpers/rate_limit.php';
require_once dirname(__DIR__) . '/helpers/mailer.php';
require_once dirname(__DIR__) . '/helpers/auth.php';
require_once dirname(__DIR__) . '/helpers/user.php';

/** POST /auth/login.php   { email, password, remember? } */
require_method('POST');
$in = json_body();
$email = normalize_email(field_string($in, 'email') ?? '');
$pw    = field_string($in, 'password') ?? '';
$remember = ($in['remember'] ?? false) === true;
if (!is_valid_email($email) || $pw === '' || strlen($pw) > 1024) {
    json_error(401, 'invalid_credentials', 'Email or password is incorrect.');
}

// Only FAILED attempts count, so normal use never gets locked out.
throttle_check('login_fail_email', $email, 5, 900);
throttle_check('login_fail_ip', client_ip(), 30, 900);

$user = find_user_by_email($email);
$ok = password_verify($pw, $user['password_hash'] ?? DUMMY_PASSWORD_HASH) && $user !== null;
if (!$ok) {
    throttle_hit('login_fail_email', $email);
    throttle_hit('login_fail_ip', client_ip());
    json_error(401, 'invalid_credentials', 'Email or password is incorrect.');
}

if ($user['status'] !== 'active') {
    json_error(403, 'account_suspended', 'This account has been suspended. Please contact support.');
}
if ($user['email_verified_at'] === null && !config('app.require_verification')) {
    // Verification is switched off for this site, so an older unverified account is simply activated.
    db()->prepare('UPDATE users SET email_verified_at = NOW() WHERE id = ? AND email_verified_at IS NULL')->execute([$user['id']]);
    $user['email_verified_at'] = gmdate('Y-m-d H:i:s');
}
if ($user['email_verified_at'] === null) {
    $sent = false;
    if (throttle_allow('resend_email_min', $email, 1, 60)) {
        try { send_otp_email($email, 'verify', otp_issue('verify', (int) $user['id'])); $sent = true; }
        catch (Throwable $e) { app_log('Login-time verification email failed for user ' . $user['id'] . ': ' . $e->getMessage()); }
    }
    json_error(403, 'email_not_verified', 'Please verify your email first. Enter the code we sent you.', ['email' => $email, 'codeSent' => $sent]);
}

if (password_needs_rehash($user['password_hash'], PASSWORD_DEFAULT)) {
    $user['password_hash'] = password_hash($pw, PASSWORD_DEFAULT);
    db()->prepare('UPDATE users SET password_hash = ? WHERE id = ?')->execute([$user['password_hash'], $user['id']]);
}
throttle_clear('login_fail_email', $email);
session_login((int) $user['id'], $user['password_hash'], $remember);
json_response(['ok' => true, 'user' => user_payload((int) $user['id'])]);
