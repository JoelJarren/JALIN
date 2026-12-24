<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/middleware/auth.php';
require_once dirname(__DIR__) . '/helpers/activity.php';
require_once dirname(__DIR__) . '/helpers/otp.php';
require_once dirname(__DIR__) . '/helpers/rate_limit.php';

/** Record a signed-in user's translator input or playback. Saves are logged by the save endpoint. */
require_method('POST');
$user = require_auth();
$input = json_body(2048);
$action = field_string($input, 'action') ?? '';
$phrase = clean_text(field_string($input, 'phrase') ?? '');
$labels = ['typed' => 'Typed in translator', 'searched' => 'Searched in translator', 'played' => 'Played in translator'];
if (!isset($labels[$action]) || $phrase === '' || str_len($phrase) > 60) {
    json_error(422, 'validation_failed', 'Choose a valid action and a phrase of 1 to 60 characters.');
}
$uid = (int) $user['id'];
$type = 'translator_' . $action;
// Blur and debounce can both send the same input. Avoid duplicate entries.
$recent = db()->prepare('SELECT 1 FROM user_activities WHERE user_id = ? AND type = ? AND title = ? AND created_at > NOW() - INTERVAL 15 SECOND LIMIT 1');
$recent->execute([$uid, $type, $phrase]);
if (!$recent->fetchColumn()) {
    throttle('translator_activity', (string) $uid, 120, 600);
    log_activity($uid, $type, $phrase, $labels[$action]);
}
json_response(['ok' => true]);
