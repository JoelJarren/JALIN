<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/middleware/admin.php';
require_once dirname(__DIR__) . '/helpers/learning.php';
require_once dirname(__DIR__) . '/helpers/activity.php';
require_once dirname(__DIR__) . '/helpers/rate_limit.php';

/**
 * POST /learning/progress.php   { lessonId, action: "start" | "complete" }
 *   start    marks the lesson in progress (idempotent) and enrols the learner in the course if needed
 *   complete marks it completed (idempotent). Minutes are measured by the SERVER from start to complete, capped, so the
 *            browser cannot inflate learning time. Completing the last lesson of a module / course records those too.
 * Everything below runs in one transaction so the dashboard never sees half-written progress.
 */
require_method('POST');
$u = require_permission('learn.use');
$uid = (int) $u['id'];
$in = json_body();
$lessonId = is_int($in['lessonId'] ?? null) ? $in['lessonId'] : (is_string($in['lessonId'] ?? null) && ctype_digit($in['lessonId']) ? (int) $in['lessonId'] : 0);
$action = $in['action'] ?? '';
if ($lessonId < 1 || !is_in($action, ['start', 'complete'])) json_error(422, 'validation_failed', 'Send a lessonId and an action of "start" or "complete".');
throttle('progress', 'user:' . $uid, 240, 3600);

$pdo = db();
$st = $pdo->prepare(
    'SELECT l.id, l.title, l.module_id, l.course_id, l.estimated_minutes, c.title AS course_title, c.short_title, c.is_published, m.title AS module_title
     FROM lessons l JOIN courses c ON c.id = l.course_id JOIN course_modules m ON m.id = l.module_id WHERE l.id = ?'
);
$st->execute([$lessonId]);
$l = $st->fetch();
// Learners only progress in published courses. (Admins previewing a draft are not tracked.)
if (!$l || !$l['is_published']) json_error(404, 'not_found', 'That lesson was not found.');
$courseId = (int) $l['course_id'];

$result = ['ok' => true, 'lessonId' => $lessonId, 'moduleCompleted' => false, 'courseCompleted' => false, 'alreadyCompleted' => false];
$pdo->beginTransaction();
try {
    // Enrol on first contact with the course.
    $e = $pdo->prepare('INSERT IGNORE INTO enrollments (user_id, course_id) VALUES (?, ?)');
    $e->execute([$uid, $courseId]);
    if ($e->rowCount() === 1) log_activity($uid, 'course_enrolled', 'Started “' . $l['course_title'] . '”', $l['short_title'], $courseId);

    // Make sure a progress row exists (started_at = now on first touch).
    $s = $pdo->prepare('INSERT IGNORE INTO lesson_progress (user_id, lesson_id, course_id) VALUES (?, ?, ?)');
    $s->execute([$uid, $lessonId, $courseId]);
    if ($s->rowCount() === 1) log_activity($uid, 'lesson_started', 'Started “' . $l['title'] . '”', $l['course_title'], $courseId, $lessonId);

    if ($action === 'complete') {
        $maxMin = min(120, max(2, (int) $l['estimated_minutes'] * 2));
        $c = $pdo->prepare(
            "UPDATE lesson_progress
             SET status = 'completed', completed_at = NOW(),
                 minutes_spent = LEAST(?, GREATEST(1, TIMESTAMPDIFF(MINUTE, started_at, NOW())))
             WHERE user_id = ? AND lesson_id = ? AND status = 'in_progress'"
        );
        $c->execute([$maxMin, $uid, $lessonId]);

        if ($c->rowCount() === 1) {
            log_activity($uid, 'lesson_completed', 'Completed “' . $l['title'] . '”', $l['course_title'], $courseId, $lessonId);

            // Module finished?
            $q = $pdo->prepare(
                "SELECT COUNT(*) AS total, SUM(lp.status = 'completed') AS done
                 FROM lessons l LEFT JOIN lesson_progress lp ON lp.lesson_id = l.id AND lp.user_id = ?
                 WHERE l.module_id = ?"
            );
            $q->execute([$uid, $l['module_id']]);
            $m = $q->fetch();
            if ((int) $m['total'] > 0 && (int) $m['done'] === (int) $m['total']) {
                $ins = $pdo->prepare('INSERT IGNORE INTO module_completions (user_id, module_id, course_id) VALUES (?, ?, ?)');
                $ins->execute([$uid, $l['module_id'], $courseId]);
                if ($ins->rowCount() === 1) {
                    $result['moduleCompleted'] = true;
                    log_activity($uid, 'module_completed', 'Finished module “' . $l['module_title'] . '”', $l['course_title'], $courseId, $lessonId);
                }
            }
            // Course finished?
            $q = $pdo->prepare(
                "SELECT COUNT(*) AS total, SUM(lp.status = 'completed') AS done
                 FROM lessons l LEFT JOIN lesson_progress lp ON lp.lesson_id = l.id AND lp.user_id = ?
                 WHERE l.course_id = ?"
            );
            $q->execute([$uid, $courseId]);
            $t = $q->fetch();
            if ((int) $t['total'] > 0 && (int) $t['done'] === (int) $t['total']) {
                $ins = $pdo->prepare('INSERT IGNORE INTO course_completions (user_id, course_id) VALUES (?, ?)');
                $ins->execute([$uid, $courseId]);
                if ($ins->rowCount() === 1) {
                    $result['courseCompleted'] = true;
                    log_activity($uid, 'course_completed', 'Completed the course “' . $l['course_title'] . '”', $l['short_title'], $courseId);
                    notify($uid, 'check', 'Course completed', 'You finished “' . $l['course_title'] . '”. Well done!');
                }
            }
            if ($result['moduleCompleted'] && !$result['courseCompleted']) {
                notify($uid, 'unlock', 'Module completed', 'You finished “' . $l['module_title'] . '” in ' . $l['course_title'] . '.');
            }
        } else {
            $result['alreadyCompleted'] = true;
        }
    }

    // Remember where the learner is. Starting a lesson that is still open makes it the resume point (re-reading a finished
    // lesson does not move it); completing a lesson moves the resume point to the next lesson still to do.
    $next = next_open_lesson(ordered_lessons($courseId), lesson_statuses($uid, $courseId));
    $now = $pdo->prepare('SELECT status FROM lesson_progress WHERE user_id = ? AND lesson_id = ?');
    $now->execute([$uid, $lessonId]);
    if ($action === 'complete') $resume = $next ? (int) $next['id'] : $lessonId;
    else $resume = $now->fetchColumn() === 'completed' ? null : $lessonId;
    $pdo->prepare('UPDATE enrollments SET last_lesson_id = COALESCE(?, last_lesson_id), last_activity_at = NOW() WHERE user_id = ? AND course_id = ?')
        ->execute([$resume, $uid, $courseId]);
    $pdo->commit();
} catch (Throwable $ex) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    throw $ex;
}

$row = courses_with_progress($uid, 'published', false, $courseId)[0] ?? null;
$result['course'] = $row ? ['id' => $row['slug'], 'completed' => (int) $row['done'], 'total' => (int) $row['lesson_count'], 'progress' => pct((int) $row['done'], (int) $row['lesson_count'])] : null;
$result['nextLessonId'] = $next ? (int) $next['id'] : null;
json_response($result);
