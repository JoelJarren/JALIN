<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/middleware/admin.php';
require_once dirname(__DIR__) . '/helpers/courses_admin.php';
require_once dirname(__DIR__) . '/helpers/rate_limit.php';

/** POST /courses/create.php   Needs course.create (superadmin, admin). Creates the course with its modules and lessons in one go. */
require_method('POST');
$u = require_permission('course.create');
$c = parse_course_payload(json_body(2 * 1048576));
if ($c['published'] && !user_can($u, 'course.publish')) {
    json_error(403, 'forbidden', 'You do not have permission to publish courses.');
}
throttle('course_create', 'user:' . $u['id'], 40, 3600);

$pdo = db();
$pdo->beginTransaction();
try {
    $pdo->prepare('INSERT INTO courses (slug, title, short_title, description, kind, level, is_published, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
        ->execute([unique_course_slug($c['title']), $c['title'], $c['short'], $c['description'], $c['kind'], $c['level'], $c['published'] ? 1 : 0, $u['id']]);
    $id = (int) $pdo->lastInsertId();
    sync_course_structure($pdo, $id, $c['modules']);
    $pdo->commit();
} catch (Throwable $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    throw $e;
}
$st = $pdo->prepare('SELECT * FROM courses WHERE id = ?');
$st->execute([$id]);
json_response(['ok' => true, 'course' => course_detail($st->fetch(), (int) $u['id'], true)], 201);
