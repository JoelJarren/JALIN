<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/middleware/auth.php';

/** POST /notifications/read.php   { ids: [1,2,3] }   Marks the user's OWN notifications as read (other ids are ignored). */
require_method('POST');
$u = require_auth();
$ids = json_body()['ids'] ?? [];
if (!is_array($ids)) json_error(422, 'validation_failed', 'ids must be a list.');
$ids = array_values(array_unique(array_filter(array_map(fn($v) => is_int($v) ? $v : (is_string($v) && ctype_digit($v) ? (int) $v : 0), array_slice($ids, 0, 200)), fn($v) => $v > 0)));
if ($ids) {
    $in = implode(',', array_fill(0, count($ids), '?'));
    db()->prepare("UPDATE notifications SET is_read = 1 WHERE user_id = ? AND id IN ($in)")->execute([$u['id'], ...$ids]);
}
json_response(['ok' => true]);
