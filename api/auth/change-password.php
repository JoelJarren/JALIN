<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/middleware/auth.php';

/** POST /auth/change-password.php  { currentPassword, newPassword } */
require_method('POST');

$u = require_auth();
$in = json_body();
$current = $in['currentPassword'] ?? '';
$newPass = $in['newPassword'] ?? '';

if (!is_string($current) || $current === '') {
    json_error(400, 'invalid_input', 'Current password is required.');
}
if (!is_string($newPass) || $newPass === '') {
    json_error(400, 'invalid_input', 'New password is required.');
}
if (strlen($newPass) < 8) {
    json_error(400, 'invalid_input', 'Password must be at least 8 characters.');
}

// Verify current password
$st = db()->prepare('SELECT password_hash FROM users WHERE id = ?');
$st->execute([$u['id']]);
$row = $st->fetch();
if (!$row || !password_verify($current, $row['password_hash'])) {
    json_error(401, 'invalid_credentials', 'Current password is incorrect.');
}

// Update password
$hash = password_hash($newPass, PASSWORD_DEFAULT);
$up = db()->prepare('UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?');
$up->execute([$hash, $u['id']]);

// Log the password change
require_once dirname(__DIR__) . '/helpers/activity.php';
log_activity($u['id'], 'password_changed', 'Password changed', '');

json_response(['ok' => true, 'message' => 'Password changed successfully.']);