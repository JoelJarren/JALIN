<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/middleware/auth.php';
require_once dirname(__DIR__) . '/helpers/user.php';
require_once dirname(__DIR__) . '/helpers/avatar.php';

/**
 * POST /profile/update.php   { name?, bio?, avatar? }   Any subset. Returns the updated user object.
 * Bio is stored as plain text (max 500 characters) and is never rendered as HTML by the UI.
 */
require_method('POST');
$u = require_auth();
$uid = (int) $u['id'];
$in = json_body(1048576);

$set = [];
$errors = [];
if (array_key_exists('name', $in)) {
    $name = clean_text(is_string($in['name']) ? $in['name'] : '');
    if (str_len($name) < 2 || str_len($name) > 40) $errors['name'] = 'Enter your name (2 to 40 characters).';
    elseif (preg_match('/[<>]/', $name)) $errors['name'] = 'Names cannot contain < or >.';
    else $set['display_name'] = $name;
}
if (array_key_exists('bio', $in)) {
    $bio = clean_text(is_string($in['bio']) ? $in['bio'] : '', true);
    if (str_len($bio) > 500) $errors['bio'] = 'Your bio can have at most 500 characters.';
    else $set['bio'] = $bio;
}
if ($errors) json_error(422, 'validation_failed', reset($errors), $errors);

$avatar = array_key_exists('avatar', $in) ? clean_avatar($in['avatar']) : null;
if ($avatar === null && !$set) json_error(422, 'validation_failed', 'Nothing to update.');

$pdo = db();
$pdo->beginTransaction();
try {
    if ($avatar !== null) {
        $set['avatar_type'] = $avatar['type'];
        $set['avatar_bg'] = $avatar['bg'];
        $set['avatar_preset'] = $avatar['preset'];
        if ($avatar['type'] === 'photo') {
            $pdo->prepare('REPLACE INTO user_avatar_photos (user_id, mime_type, data) VALUES (?, ?, ?)')->execute([$uid, $avatar['mime'], $avatar['bytes']]);
        } else {
            $pdo->prepare('DELETE FROM user_avatar_photos WHERE user_id = ?')->execute([$uid]);   // no orphaned photos
        }
    }
    $cols = implode(', ', array_map(fn($k) => "`$k` = ?", array_keys($set)));   // keys are fixed strings above, never user input
    $pdo->prepare("UPDATE user_profiles SET $cols WHERE user_id = ?")->execute([...array_values($set), $uid]);
    $pdo->commit();
} catch (Throwable $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    throw $e;
}
json_response(user_payload($uid));
