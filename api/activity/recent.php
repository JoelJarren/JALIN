<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/middleware/auth.php';
require_once dirname(__DIR__) . '/helpers/user.php';

/**
 * GET /activity/recent.php?limit=5     (1 to 100)   The signed-in user's own activity, newest first.
 * Optional type filters the feed before applying the limit.
 */
require_method('GET');
$u = require_auth();
$limit = isset($_GET['limit']) && ctype_digit((string) $_GET['limit']) ? max(1, min(100, (int) $_GET['limit'])) : 5;
$map = ['lesson_started' => 'lesson', 'lesson_completed' => 'lesson', 'module_completed' => 'module', 'course_enrolled' => 'course', 'course_completed' => 'course',
    'password_changed' => 'account', 'translator_typed' => 'translator', 'translator_searched' => 'translator',
    'translator_played' => 'translator', 'translator_saved' => 'translator'];
$filter = isset($_GET['type']) && is_string($_GET['type']) ? $_GET['type'] : 'all';
$types = array_keys(array_filter($map, fn($group) => $group === $filter));
if ($filter !== 'all' && !$types) json_error(422, 'invalid_type', 'Choose a valid activity type.');
$where = $types ? ' AND type IN (' . implode(',', array_fill(0, count($types), '?')) . ')' : '';
$st = db()->prepare('SELECT id, type, title, meta, created_at FROM user_activities WHERE user_id = ?' . $where . ' ORDER BY created_at DESC, id DESC LIMIT ' . $limit);
$st->execute(array_merge([$u['id']], $types));
json_response(array_map(fn($r) => [
    'id' => (int) $r['id'], 'type' => $map[$r['type']] ?? 'lesson', 'title' => $r['title'], 'meta' => $r['meta'], 'at' => iso_utc($r['created_at']),
], $st->fetchAll()));
