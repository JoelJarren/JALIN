<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/helpers/otp.php';
require_once dirname(__DIR__) . '/helpers/rate_limit.php';
require_once dirname(__DIR__) . '/helpers/mailer.php';
require_once dirname(__DIR__) . '/helpers/user.php';

/**
 * POST /auth/forgot-password.php   { email }
 * Same answer whether or not the account exists (no account discovery). Mail failures are logged, not revealed.
 */
require_method('POST');
$email = normalize_email(field_string(json_body(), 'email') ?? '');
if (!is_valid_email($email)) json_error(422, 'validation_failed', 'Enter a valid email address.');

throttle('forgot_ip', client_ip(), 15, 3600);
if (!throttle_allow('forgot_email_min', $email, 1, 60) || !throttle_allow('forgot_email_hour', $email, 5, 3600)) {
    header('Retry-After: 60');
    json_error(429, 'rate_limited', 'Please wait a minute before asking for another code.');
}

$user = find_user_by_email($email);
if ($user && $user['status'] === 'active') {
    try {
        send_otp_email($email, 'reset', otp_issue('reset', (int) $user['id']));
    } catch (Throwable $e) {
        app_log('Password reset email failed for user ' . $user['id'] . ': ' . $e->getMessage());
    }
}
json_response(['ok' => true, 'message' => 'If an account exists for that email, a reset code is on its way.', 'expiresInMinutes' => OTP_TTL_MINUTES]);
