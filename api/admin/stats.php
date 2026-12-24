<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/middleware/admin.php';
require_once dirname(__DIR__) . '/helpers/learning.php';

/**
 * GET /admin/stats.php?tz=   Platform numbers straight from the database.
 *   dashboard.platform (admin, superadmin): courses, lessons, enrollments, completions, 7-day lesson chart.
 *   dashboard.users    (superadmin only)  : adds user totals, role split, new/active users and the platform activity feed.
 */
require_method('GET');
$u = require_permission('dashboard.platform');
$tz = request_tz();
$one = fn(string $sql) => (int) db()->query($sql)->fetchColumn();

$out = [
    'totalCourses'       => $one('SELECT COUNT(*) FROM courses'),
    'publishedCourses'   => $one('SELECT COUNT(*) FROM courses WHERE is_published = 1'),
    'draftCourses'       => $one('SELECT COUNT(*) FROM courses WHERE is_published = 0'),
    'totalLessons'       => $one('SELECT COUNT(*) FROM lessons'),
    'enrollments'        => $one('SELECT COUNT(*) FROM enrollments'),
    'courseCompletions'  => $one('SELECT COUNT(*) FROM course_completions'),
    'lessonsCompleted'   => $one("SELECT COUNT(*) FROM lesson_progress WHERE status = 'completed'"),
];

$byDay = [];
foreach (db()->query("SELECT completed_at FROM lesson_progress WHERE status = 'completed' AND completed_at >= (NOW() - INTERVAL 9 DAY)")->fetchAll(PDO::FETCH_COLUMN) as $at) {
    $d = local_day($at, $tz);
    $byDay[$d] = ($byDay[$d] ?? 0) + 1;
}
$today = new DateTimeImmutable('now', $tz);
$out['week'] = [];
for ($i = 6; $i >= 0; $i--) {
    $d = $today->modify("-$i day");
    $out['week'][] = ['date' => $d->setTime(12, 0)->format('c'), 'lessons' => $byDay[$d->format('Y-m-d')] ?? 0];
}

if (user_can($u, 'dashboard.users')) {
    $out['totalUsers'] = $one('SELECT COUNT(*) FROM users');
    $out['newUsersWeek'] = $one('SELECT COUNT(*) FROM users WHERE created_at >= (NOW() - INTERVAL 7 DAY)');
    $out['activeLearnersWeek'] = $one("SELECT COUNT(DISTINCT user_id) FROM user_activities WHERE type IN ('course_enrolled','lesson_started','lesson_completed','module_completed','course_completed') AND created_at >= (NOW() - INTERVAL 7 DAY)");
    $out['roles'] = ['superadmin' => 0, 'admin' => 0, 'user' => 0];
    foreach (db()->query('SELECT r.slug, COUNT(u.id) AS n FROM roles r LEFT JOIN users u ON u.role_id = r.id GROUP BY r.slug')->fetchAll() as $r) $out['roles'][$r['slug']] = (int) $r['n'];
    $out['recent'] = array_map(fn($r) => ['who' => $r['display_name'], 'title' => $r['title'], 'meta' => $r['meta'], 'at' => iso_utc($r['created_at'])],
        db()->query("SELECT a.title, a.meta, a.created_at, p.display_name FROM user_activities a JOIN user_profiles p ON p.user_id = a.user_id WHERE a.type IN ('course_enrolled','lesson_started','lesson_completed','module_completed','course_completed') ORDER BY a.created_at DESC, a.id DESC LIMIT 8")->fetchAll());
}
json_response($out);
