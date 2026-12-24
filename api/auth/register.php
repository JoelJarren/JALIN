<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/helpers/otp.php';
require_once dirname(__DIR__) . '/helpers/rate_limit.php';
require_once dirname(__DIR__) . '/helpers/mailer.php';
require_once dirname(__DIR__) . '/helpers/auth.php';
require_once dirname(__DIR__) . '/helpers/user.php';

/**
 * POST /auth/register.php   { name, email, password }
 * Public sign-up ALWAYS creates a plain "user" (role id 3): the request body can never choose a role.
 * REQUIRE_EMAIL_VERIFICATION=true (default): creates an UNVERIFIED account and emails a 6-digit code; the user is
 *   not logged in until the code is verified.
 * REQUIRE_EMAIL_VERIFICATION=false: the account is active immediately and the user is logged in.
 */
require_method('POST');
$in = json_body();
$name  = clean_text(field_string($in, 'name') ?? '');
$email = normalize_email(field_string($in, 'email') ?? '');
$pw    = field_string($in, 'password') ?? '';

$errors = [];
if (str_len($name) < 2 || str_len($name) > 40) $errors['name'] = 'Enter your name (2 to 40 characters).';
elseif (preg_match('/[<>]/', $name)) $errors['name'] = 'Names cannot contain < or >.';
if (!is_valid_email($email)) $errors['email'] = 'Enter a valid email address.';
if (($p = password_problem($pw)) !== null) $errors['password'] = $p;
if ($errors) json_error(422, 'validation_failed', 'Please check the highlighted fields.', $errors);

throttle('register_ip', client_ip(), 10, 3600);
throttle('register_email', $email, 5, 3600);

$verificationRequired = (bool) config('app.require_verification');
$existing = find_user_by_email($email);
if ($existing && ($existing['email_verified_at'] !== null || !$verificationRequired)) {
    json_error(409, 'email_taken', 'An account with this email already exists. Try logging in instead.');
}

$hash = password_hash($pw, PASSWORD_DEFAULT);
$pdo = db();
try {
    $pdo->beginTransaction();
    if ($existing) {
        // Unverified account: whoever proves they own the mailbox (via the code) completes it. It cannot log in before that.
        $uid = (int) $existing['id'];
        $pdo->prepare('UPDATE users SET password_hash = ? WHERE id = ?')->execute([$hash, $uid]);
        $pdo->prepare('UPDATE user_profiles SET display_name = ? WHERE user_id = ?')->execute([$name, $uid]);
    } else {
        $pdo->prepare('INSERT INTO users (email, password_hash, role_id, email_verified_at) VALUES (?, ?, ?, ?)')
            ->execute([$email, $hash, role_id_for(ROLE_USER), $verificationRequired ? null : gmdate('Y-m-d H:i:s')]);
        $uid = (int) $pdo->lastInsertId();
        $pdo->prepare('INSERT INTO user_profiles (user_id, display_name) VALUES (?, ?)')->execute([$uid, $name]);
        $pdo->prepare('INSERT INTO user_preferences (user_id) VALUES (?)')->execute([$uid]);
    }
    $pdo->commit();
} catch (PDOException $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    if ($e->getCode() === '23000') json_error(409, 'email_taken', 'An account with this email already exists. Try logging in instead.');
    throw $e;
}

if (!$verificationRequired) {
    $pdo->prepare("INSERT INTO notifications (user_id, icon, title, message) VALUES (?, 'check', 'Welcome to JALIN', 'Your account is ready. Pick a course and start with a short lesson.')")->execute([$uid]);
    session_login($uid, $hash, false);
    json_response(['ok' => true, 'verificationRequired' => false, 'user' => user_payload($uid)], 201);
}

$code = otp_issue('verify', $uid);
try {
    send_otp_email($email, 'verify', $code);
} catch (Throwable $e) {
    app_log('Verification email failed for user ' . $uid . ': ' . $e->getMessage());
    json_error(502, 'mail_failed', "Your account was created, but we couldn't send the verification email. Wait a minute, then choose “Resend code”.");
}

json_response(['ok' => true, 'verificationRequired' => true, 'email' => $email, 'expiresInMinutes' => OTP_TTL_MINUTES], 201);
