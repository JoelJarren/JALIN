<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/middleware/admin.php';
require_once dirname(__DIR__) . '/helpers/courses_admin.php';

/** POST /courses/status.php { id, published } */
require_method('POST');
$user = require_permission('course.publish');
$input = json_body();
$id = int_or_null($input['id'] ?? null);
if ($id === null || !is_bool($input['published'] ?? null)) {
    json_error(422, 'validation_failed', 'Provide a course ID and a publication status.');
}
$pdo = db();
$pdo->beginTransaction();
try {
    $st = $pdo->prepare('SELECT id FROM courses WHERE id = ? FOR UPDATE');
    $st->execute([$id]);
    if (!$st->fetchColumn()) { $pdo->rollBack(); json_error(404, 'not_found', 'That course was not found.'); }
    $pdo->prepare('UPDATE courses SET is_published = ? WHERE id = ?')->execute([(int) $input['published'], $id]);
    $pdo->commit();
} catch (Throwable $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    throw $e;
}
app_log('Course ' . $id . ' publication status changed by user ' . $user['id']);
json_response(['ok' => true, 'published' => $input['published']]);
