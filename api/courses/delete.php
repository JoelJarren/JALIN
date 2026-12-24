<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/middleware/admin.php';
require_once dirname(__DIR__) . '/helpers/courses_admin.php';

/** POST /courses/delete.php   { id }   Needs course.delete (superadmin only). Removes the course, its modules, lessons and learner progress. */
require_method('POST');
$u = require_permission('course.delete');
$id = int_or_null(json_body()['id'] ?? null);
if ($id === null) json_error(422, 'validation_failed', 'Say which course to delete.');
$st = db()->prepare('DELETE FROM courses WHERE id = ?');
$st->execute([$id]);
if ($st->rowCount() === 0) json_error(404, 'not_found', 'That course was not found.');
app_log('Course ' . $id . ' deleted by user ' . $u['id']);
json_response(['ok' => true]);
