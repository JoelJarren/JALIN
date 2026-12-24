<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/middleware/admin.php';
require_once dirname(__DIR__) . '/helpers/learning.php';
require_once dirname(__DIR__) . '/helpers/activity.php';

/** POST /learning/enroll.php   { course: <slug|id> }   Join a published course (idempotent). */
require_method('POST');
$u = require_permission('learn.use');
$ref = field_string(json_body(), 'course') ?? '';
$course = $ref !== '' && strlen($ref) <= 80 ? find_course($ref, false) : null;
if (!$course) json_error(404, 'not_found', 'That course was not found.');

$st = db()->prepare('INSERT IGNORE INTO enrollments (user_id, course_id) VALUES (?, ?)');
$st->execute([$u['id'], $course['id']]);
$joined = $st->rowCount() === 1;
if ($joined) {
    log_activity((int) $u['id'], 'course_enrolled', 'Started “' . $course['title'] . '”', $course['short_title'], (int) $course['id']);
}
json_response(['ok' => true, 'enrolled' => true, 'newlyEnrolled' => $joined]);
