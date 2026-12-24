<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/middleware/admin.php';
require_once dirname(__DIR__) . '/helpers/learning.php';

/**
 * GET /learning/overview.php?tz=<IANA zone>
 * The learner's own dashboard numbers, computed from the database on every request (nothing is cached or invented).
 * With no activity every figure is 0 and the charts come back as all-zero series.
 */
require_method('GET');
$u = require_permission('learn.use');
$uid = (int) $u['id'];
$tz = request_tz();
$prefs = pref_row($uid);

// Courses this learner has joined (published only). Progress = completed lessons / lessons in those courses.
$mine = courses_with_progress($uid, 'published', true);
$modules = [];
$totalLessons = 0;
$doneLessons = 0;
foreach ($mine as $c) {
    $modules[] = ['id' => $c['slug'], 'name' => $c['title'], 'short' => $c['short_title'], 'completed' => (int) $c['done'], 'total' => (int) $c['lesson_count']];
    $totalLessons += (int) $c['lesson_count'];
    $doneLessons += (int) $c['done'];
}

$counts = db()->prepare(
    'SELECT (SELECT COUNT(*) FROM course_completions cc JOIN courses c ON c.id = cc.course_id WHERE cc.user_id = ? AND c.is_published = 1) AS completed_courses,
            (SELECT COUNT(*) FROM courses WHERE is_published = 1) AS total_courses'
);
$counts->execute([$uid]);
$cnt = $counts->fetch();

// Every completed lesson in the last ~13 months: enough for the 4-week chart and any realistic streak.
$st = db()->prepare("SELECT completed_at, minutes_spent FROM lesson_progress WHERE user_id = ? AND status = 'completed' AND completed_at >= (NOW() - INTERVAL 400 DAY)");
$st->execute([$uid]);
$byDay = [];
$totalMinutes = 0;
foreach ($st->fetchAll() as $r) {
    $d = local_day($r['completed_at'], $tz);
    $byDay[$d]['minutes'] = ($byDay[$d]['minutes'] ?? 0) + (int) $r['minutes_spent'];
    $byDay[$d]['lessons'] = ($byDay[$d]['lessons'] ?? 0) + 1;
}
$all = db()->prepare("SELECT COALESCE(SUM(minutes_spent), 0) FROM lesson_progress WHERE user_id = ? AND status = 'completed'");
$all->execute([$uid]);
$totalMinutes = (int) $all->fetchColumn();

$today = new DateTimeImmutable('now', $tz);
$sum = function (int $fromAgo, int $toAgo) use ($byDay, $today): array {   // inclusive range of "days ago"
    $m = 0; $l = 0;
    for ($i = $fromAgo; $i >= $toAgo; $i--) {
        $k = $today->modify("-$i day")->format('Y-m-d');
        $m += $byDay[$k]['minutes'] ?? 0;
        $l += $byDay[$k]['lessons'] ?? 0;
    }
    return ['minutes' => $m, 'lessons' => $l];
};

$week = [];
for ($i = 6; $i >= 0; $i--) {
    $d = $today->modify("-$i day");
    $k = $d->format('Y-m-d');
    $week[] = ['date' => $d->setTime(12, 0)->format('c'), 'minutes' => $byDay[$k]['minutes'] ?? 0, 'lessons' => $byDay[$k]['lessons'] ?? 0];
}
$month = [];
foreach ([[3, '3 wks ago'], [2, '2 wks ago'], [1, 'Last wk'], [0, 'This wk']] as [$w, $label]) {
    $month[] = ['label' => $label] + $sum($w * 7 + 6, $w * 7);
}

// Streak: consecutive local days with at least one completed lesson. Today may still be empty without breaking it.
$streak = 0;
$cursor = isset($byDay[$today->format('Y-m-d')]) ? 0 : 1;
while (isset($byDay[$today->modify("-$cursor day")->format('Y-m-d')])) { $streak++; $cursor++; }

json_response([
    'overallProgress'  => pct($doneLessons, $totalLessons),
    'completedLessons' => $doneLessons,
    'totalLessons'     => $totalLessons,
    'totalMinutes'     => $totalMinutes,
    'weekMinutes'      => $month[3]['minutes'],
    'weekLessons'      => $month[3]['lessons'],
    'dailyGoalMinutes' => (int) $prefs['daily_goal_minutes'],
    'streakDays'       => $streak,
    'completedCourses' => (int) $cnt['completed_courses'],
    'enrolledCourses'  => count($mine),
    'totalCourses'     => (int) $cnt['total_courses'],
    'modules'          => $modules,
    'week'             => $week,
    'month'            => $month,
]);
