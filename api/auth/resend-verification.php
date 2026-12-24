<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/helpers/otp.php';
require_once dirname(__DIR__) . '/helpers/rate_limit.php';
require_once dirname(__DIR__) . '/helpers/mailer.php';
require_once dirname(__DIR__) . '/helpers/user.php';

/** POST /auth/resend-verification.php   { email }   Always answers the same way, whether or not the account exists. */
require_method('POST');
$email = normalize_email(field_string(json_body(), 'email') ?? '');
if (!is_valid_email($email)) json_error(422, 'validation_failed', 'Enter a valid email address.');

throttle('resend_ip', client_ip(), 15, 3600);
if (!throttle_allow('resend_email_min', $email, 1, 60) || !throttle_allow('resend_email_hour', $email, 5, 3600)) {
    header('Retry-After: 60');
    json_error(429, 'rate_limited', 'Please wait a minute before asking for another code.');
}

$user = find_user_by_email($email);
if ($user && $user['status'] === 'active' && $user['email_verified_at'] === null) {
    try {
        send_otp_email($email, 'verify', otp_issue('verify', (int) $user['id']));
    } catch (Throwable $e) {
        app_log('Resend verification failed for user ' . $user['id'] . ': ' . $e->getMessage());
    }
}
json_response(['ok' => true, 'message' => 'If that account is waiting for verification, a new code is on its way.']);
