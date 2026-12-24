<?php
declare(strict_types=1);
require_once __DIR__ . '/bootstrap.php';
require_once __DIR__ . '/middleware/auth.php';
require_once __DIR__ . '/helpers/user.php';

/** GET /notifications.php   The signed-in user's latest 20 notifications. */
require_method('GET');
$u = require_auth();
$st = db()->prepare('SELECT id, icon, title, message, is_read, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 20');
$st->execute([$u['id']]);
json_response(array_map(fn($r) => [
    'id' => (int) $r['id'], 'icon' => $r['icon'], 'title' => $r['title'], 'message' => $r['message'],
    'at' => iso_utc($r['created_at']), 'read' => (bool) $r['is_read'],
], $st->fetchAll()));
