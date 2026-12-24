<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/helpers/otp.php';
require_once dirname(__DIR__) . '/helpers/rate_limit.php';
require_once dirname(__DIR__) . '/helpers/auth.php';
require_once dirname(__DIR__) . '/helpers/user.php';

/**
 * POST /auth/verify-email.php   { email, code }
 * On success the email is marked verified and the user is logged in.
 */
require_method('POST');
$in = json_body();
$email = normalize_email(field_string($in, 'email') ?? '');
$code  = preg_replace('/\s+/', '', field_string($in, 'code') ?? '') ?? '';
if (!is_valid_email($email) || $code === '') json_error(422, 'validation_failed', 'Enter your email and the 6-digit code.');

throttle('verify_ip', client_ip(), 30, 900);

$user = find_user_by_email($email);
if (!$user || $user['status'] !== 'active') otp_error('invalid');
if ($user['email_verified_at'] !== null) json_error(409, 'already_verified', 'This email is already verified. Please log in.');

$result = otp_check('verify', (int) $user['id'], $code);
if ($result !== 'ok') otp_error($result);

$uid = (int) $user['id'];
db()->prepare('UPDATE users SET email_verified_at = NOW() WHERE id = ? AND email_verified_at IS NULL')->execute([$uid]);
db()->prepare("INSERT INTO notifications (user_id, icon, title, message) VALUES (?, 'check', 'Welcome to JALIN', 'Your email is verified. Pick a language module and start with a short lesson.')")->execute([$uid]);
session_login($uid, $user['password_hash'], false);
json_response(['ok' => true, 'user' => user_payload($uid)]);
