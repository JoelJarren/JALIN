<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/middleware/admin.php';
require_once dirname(__DIR__) . '/helpers/learning.php';

/** GET /learning/lesson.php?id=<lessonId>   The lesson player data. Drafts only for roles that may read drafts. */
require_method('GET');
$u = require_permission('learn.use');
$id = int_or_null_get($_GET['id'] ?? null);
if ($id === null) json_error(422, 'validation_failed', 'Say which lesson you want.');

$st = db()->prepare(
    'SELECT l.id, l.title, l.summary, l.content, l.estimated_minutes, l.course_id, l.module_id,
            c.slug AS course_slug, c.title AS course_title, c.is_published, m.title AS module_title
     FROM lessons l JOIN courses c ON c.id = l.course_id JOIN course_modules m ON m.id = l.module_id WHERE l.id = ?'
);
$st->execute([$id]);
$l = $st->fetch();
if (!$l || (!$l['is_published'] && !user_can($u, 'course.read_drafts'))) json_error(404, 'not_found', 'That lesson was not found.');

$all = ordered_lessons((int) $l['course_id']);
$statuses = lesson_statuses((int) $u['id'], (int) $l['course_id']);
$idx = 0;
foreach ($all as $i => $row) if ((int) $row['id'] === $id) $idx = $i;
$prev = $all[$idx - 1]['id'] ?? null;
$next = $all[$idx + 1]['id'] ?? null;

json_response([
    'id' => (int) $l['id'], 'title' => $l['title'], 'summary' => $l['summary'], 'content' => (string) $l['content'],
    'minutes' => (int) $l['estimated_minutes'],
    'status' => ($statuses[$id] ?? '') === 'completed' ? 'completed' : (isset($statuses[$id]) ? 'in_progress' : 'new'),
    'course' => ['id' => $l['course_slug'], 'name' => $l['course_title']],
    'module' => ['id' => (int) $l['module_id'], 'title' => $l['module_title']],
    'position' => ['index' => $idx + 1, 'total' => count($all)],
    'prevLessonId' => $prev !== null ? (int) $prev : null,
    'nextLessonId' => $next !== null ? (int) $next : null,
]);

function int_or_null_get(mixed $v): ?int
{
    return is_string($v) && ctype_digit($v) && (int) $v > 0 ? (int) $v : null;
}
