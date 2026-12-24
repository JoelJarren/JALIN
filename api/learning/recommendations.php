<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/middleware/admin.php';
require_once dirname(__DIR__) . '/helpers/learning.php';

/** GET /learning/recommendations.php   Next lessons in courses the learner started, then courses they have not started. Up to 3. */
require_method('GET');
$u = require_permission('learn.use');
$uid = (int) $u['id'];
$mark = fn(string $s): string => mb_strtoupper(mb_substr(trim($s), 0, 1, 'UTF-8'), 'UTF-8');

$recs = [];
foreach (courses_with_progress($uid, 'published') as $c) {
    if (!$c['enrolled'] || (int) $c['lesson_count'] === 0 || (int) $c['done'] >= (int) $c['lesson_count']) continue;
    $next = next_open_lesson(ordered_lessons((int) $c['id']), lesson_statuses($uid, (int) $c['id']));
    if (!$next) continue;
    $recs[] = ['id' => 'l' . $next['id'], 'kind' => 'Lesson', 'title' => $next['title'], 'meta' => $next['estimated_minutes'] . ' min · ' . $c['short_title'],
               'mark' => $mark($c['short_title']), 'href' => '#/learn?lesson=' . $next['id']];
    if (count($recs) >= 2) break;
}
foreach (courses_with_progress($uid, 'published') as $c) {
    if (count($recs) >= 3) break;
    if ($c['enrolled'] || (int) $c['lesson_count'] === 0) continue;
    $recs[] = ['id' => 'c' . $c['id'], 'kind' => 'Course', 'title' => $c['title'], 'meta' => $c['lesson_count'] . ' lessons · ' . $c['short_title'],
               'mark' => $mark($c['short_title']), 'href' => '#/learn?course=' . $c['slug']];
}
json_response($recs);
