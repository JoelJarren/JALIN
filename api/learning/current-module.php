<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/middleware/admin.php';
require_once dirname(__DIR__) . '/helpers/learning.php';

/**
 * GET /learning/current-module.php
 * The "Continue learning" card: the course the learner touched most recently that is not finished.
 * Responds with null when the learner has not started any course yet (the UI shows an empty state).
 */
require_method('GET');
$u = require_permission('learn.use');
$uid = (int) $u['id'];

$mine = courses_with_progress($uid, 'published', true);   // most recently active first
$mine = array_values(array_filter($mine, fn($c) => (int) $c['lesson_count'] > 0));
if (!$mine) json_response(null);

$pick = $mine[0];
foreach ($mine as $c) if ((int) $c['done'] < (int) $c['lesson_count']) { $pick = $c; break; }

$lessons = ordered_lessons((int) $pick['id']);
$statuses = lesson_statuses($uid, (int) $pick['id']);
$current = null;
if ($pick['last_lesson_id'] !== null) {
    foreach ($lessons as $l) {
        if ((int) $l['id'] === (int) $pick['last_lesson_id'] && ($statuses[(int) $l['id']] ?? '') !== 'completed') { $current = $l; break; }
    }
}
$current ??= next_open_lesson($lessons, $statuses) ?? end($lessons);

// The path shows the lessons of the module the learner is in.
$path = array_values(array_filter($lessons, fn($l) => (int) $l['module_id'] === (int) $current['module_id']));
$idx = 0;
foreach ($path as $i => $l) if ((int) $l['id'] === (int) $current['id']) $idx = $i;

$others = [];
foreach ($mine as $c) {
    if ((int) $c['id'] === (int) $pick['id']) continue;
    $others[] = ['id' => $c['slug'], 'name' => $c['short_title'], 'progress' => pct((int) $c['done'], (int) $c['lesson_count']), 'href' => '#/learn?course=' . $c['slug']];
}

json_response([
    'id'                 => $pick['slug'],
    'language'           => $pick['title'],
    'short'              => $pick['short_title'],
    'level'              => ucfirst($pick['level']),
    'progress'           => pct((int) $pick['done'], (int) $pick['lesson_count']),
    'minutesLeft'        => (int) $current['estimated_minutes'],
    'currentLessonIndex' => $idx,
    'currentLessonId'    => (int) $current['id'],
    'moduleTitle'        => $current['module_title'],
    'lessons'            => array_map(fn($l) => $l['title'], $path),
    'lessonStates'       => array_map(fn($l) => ($statuses[(int) $l['id']] ?? '') === 'completed' ? 'done' : ((int) $l['id'] === (int) $current['id'] ? 'current' : 'todo'), $path),
    'courseCompleted'    => (int) $pick['done'] >= (int) $pick['lesson_count'],
    'href'               => '#/learn?lesson=' . (int) $current['id'],
    'courseHref'         => '#/learn?course=' . $pick['slug'],
    'others'             => array_slice($others, 0, 4),
]);
