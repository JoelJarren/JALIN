<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/middleware/admin.php';
require_once dirname(__DIR__) . '/helpers/courses_admin.php';

/** POST /courses/update.php   { id, ...same fields as create }   Needs course.update (superadmin only). */
require_method('POST');
$u = require_permission('course.update');
$in = json_body(2 * 1048576);
$id = int_or_null($in['id'] ?? null);
if ($id === null) json_error(422, 'validation_failed', 'Say which course to update.');
$c = parse_course_payload($in);

$pdo = db();
$pdo->beginTransaction();
try {
    $st = $pdo->prepare('SELECT * FROM courses WHERE id = ? FOR UPDATE');
    $st->execute([$id]);
    $existing = $st->fetch();
    if (!$existing) { $pdo->rollBack(); json_error(404, 'not_found', 'That course was not found.'); }
    if ((bool) $existing['is_published'] !== $c['published'] && !user_can($u, 'course.publish')) {
        $pdo->rollBack();
        json_error(403, 'forbidden', 'You do not have permission to change publication status.');
    }
    $pdo->prepare('UPDATE courses SET title = ?, short_title = ?, description = ?, kind = ?, level = ?, is_published = ? WHERE id = ?')
        ->execute([$c['title'], $c['short'], $c['description'], $c['kind'], $c['level'], $c['published'] ? 1 : 0, $id]);
    sync_course_structure($pdo, $id, $c['modules']);
    $pdo->commit();
} catch (Throwable $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    throw $e;
}
$st = $pdo->prepare('SELECT * FROM courses WHERE id = ?');
$st->execute([$id]);
json_response(['ok' => true, 'course' => course_detail($st->fetch(), (int) $u['id'], true)]);
