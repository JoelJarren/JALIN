<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/middleware/admin.php';
require_once dirname(__DIR__) . '/helpers/courses_admin.php';

/**
 * GET /courses/show.php?course=<slug|id>            -> course + modules + lessons, with my lesson states
 * GET /courses/show.php?course=<slug|id>&edit=1     -> same plus lesson content, for the editor (needs course.update)
 * Drafts are only visible to roles with course.read_drafts.
 */
require_method('GET');
$u = require_permission('learn.use');
$edit = ($_GET['edit'] ?? '') === '1';
if ($edit) require_permission('course.update');
$ref = is_string($_GET['course'] ?? null) ? $_GET['course'] : '';
if ($ref === '' || strlen($ref) > 80) json_error(422, 'validation_failed', 'Say which course you want.');
$course = find_course($ref, user_can($u, 'course.read_drafts'));
if (!$course) json_error(404, 'not_found', 'That course was not found.');
json_response(course_detail($course, (int) $u['id'], $edit));
