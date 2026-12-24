<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/middleware/admin.php';
require_once dirname(__DIR__) . '/helpers/learning.php';

/**
 * GET /courses/index.php                -> published courses with MY progress (needs learn.use)
 * GET /courses/index.php?scope=manage   -> every course including drafts, with platform counts (needs course.read_drafts)
 */
require_method('GET');
if (($_GET['scope'] ?? '') === 'manage') {
    $u = require_permission('course.read_drafts');
    $rows = db()->query(
        'SELECT c.id, c.slug, c.title, c.short_title, c.kind, c.level, c.is_published, c.created_at, p.display_name AS author,
           (SELECT COUNT(*) FROM course_modules m WHERE m.course_id = c.id) AS modules,
           (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS lessons,
           (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS enrollments,
           (SELECT COUNT(*) FROM course_completions cc WHERE cc.course_id = c.id) AS completions
         FROM courses c LEFT JOIN user_profiles p ON p.user_id = c.created_by
         ORDER BY c.created_at DESC, c.id DESC'
    )->fetchAll();
    json_response(['courses' => array_map(fn($r) => [
        'id' => (int) $r['id'], 'slug' => $r['slug'], 'name' => $r['title'], 'short' => $r['short_title'], 'kind' => $r['kind'],
        'level' => ucfirst($r['level']), 'published' => (bool) $r['is_published'], 'createdAt' => iso_utc($r['created_at']),
        'author' => $r['author'], 'modules' => (int) $r['modules'], 'lessons' => (int) $r['lessons'],
        'enrollments' => (int) $r['enrollments'], 'completions' => (int) $r['completions'],
    ], $rows), 'can' => [
        'create' => user_can($u, 'course.create'), 'update' => user_can($u, 'course.update'), 'delete' => user_can($u, 'course.delete'),
        'publish' => user_can($u, 'course.publish'),
    ]]);
}
$u = require_permission('learn.use');
json_response(['courses' => array_map('course_card', courses_with_progress((int) $u['id'], 'published'))]);
