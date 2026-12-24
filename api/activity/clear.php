<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/middleware/auth.php';

/** Clear only the signed-in user's activity log. Learning progress and saved phrases remain. */
require_method('POST');
$user = require_auth();
$st = db()->prepare('DELETE FROM user_activities WHERE user_id = ?');
$st->execute([$user['id']]);
json_response(['ok' => true, 'deleted' => $st->rowCount()]);
