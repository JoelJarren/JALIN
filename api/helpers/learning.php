<?php
declare(strict_types=1);

require_once __DIR__ . '/user.php';

/* ---------- Time zone (charts group activity by the learner's local day) ---------- */

function request_tz(): DateTimeZone
{
    $tz = $_GET['tz'] ?? 'UTC';
    return new DateTimeZone(is_string($tz) && in_array($tz, DateTimeZone::listIdentifiers(), true) ? $tz : 'UTC');
}

/** 'YYYY-MM-DD HH:MM:SS' (UTC, from the database) -> local calendar day 'Y-m-d'. */
function local_day(string $utc, DateTimeZone $tz): string
{
    return (new DateTimeImmutable($utc, new DateTimeZone('UTC')))->setTimezone($tz)->format('Y-m-d');
}

/* ---------- Courses ---------- */

function slugify(string $s): string
{
    $s = mb_strtolower(trim($s), 'UTF-8');
    $t = @iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $s);
    $s = ($t !== false && $t !== '') ? $t : $s;
    $s = preg_replace('/[^a-z0-9]+/', '-', $s) ?? '';
    $s = trim($s, '-');
    return $s !== '' ? mb_substr($s, 0, 60) : 'course';
}

function unique_course_slug(string $title): string
{
    $base = slugify($title);
    $slug = $base;
    $st = db()->prepare('SELECT 1 FROM courses WHERE slug = ?');
    for ($i = 2; $i < 500; $i++) {
        $st->execute([$slug]);
        if (!$st->fetchColumn()) return $slug;
        $slug = $base . '-' . $i;
    }
    return $base . '-' . bin2hex(random_bytes(3));
}

/**
 * Courses with this learner's progress. $mode: 'published' (what learners see) | 'all' (admin view).
 * Extra filter: $onlyEnrolled = only courses the learner has joined.
 */
function courses_with_progress(int $userId, string $mode = 'published', bool $onlyEnrolled = false, ?int $courseId = null): array
{
    $sql = 'SELECT c.id, c.slug, c.title, c.short_title, c.description, c.kind, c.level, c.is_published, c.created_at,
              (SELECT COUNT(*) FROM course_modules m WHERE m.course_id = c.id) AS module_count,
              (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS lesson_count,
              (SELECT COALESCE(SUM(l.estimated_minutes), 0) FROM lessons l WHERE l.course_id = c.id) AS est_minutes,
              (SELECT COUNT(*) FROM lesson_progress lp WHERE lp.user_id = ? AND lp.course_id = c.id AND lp.status = \'completed\') AS done,
              (e.user_id IS NOT NULL) AS enrolled, e.last_activity_at, e.last_lesson_id,
              (cc.user_id IS NOT NULL) AS completed
            FROM courses c
            LEFT JOIN enrollments e ON e.course_id = c.id AND e.user_id = ?
            LEFT JOIN course_completions cc ON cc.course_id = c.id AND cc.user_id = ?
            WHERE 1 = 1';
    if ($mode === 'published') $sql .= ' AND c.is_published = 1';
    if ($onlyEnrolled) $sql .= ' AND e.user_id IS NOT NULL';
    $args = [$userId, $userId, $userId];
    if ($courseId !== null) { $sql .= ' AND c.id = ?'; $args[] = $courseId; }
    $sql .= $onlyEnrolled ? ' ORDER BY e.last_activity_at DESC, c.id' : ' ORDER BY c.created_at DESC, c.id DESC';
    $st = db()->prepare($sql);
    $st->execute($args);
    return $st->fetchAll();
}

function pct(int $done, int $total): int
{
    return $total > 0 ? (int) round($done / $total * 100) : 0;
}

/** Shape used by the Learn page, dashboard and profile pickers. "id" is the slug (stable, URL-safe). */
function course_card(array $r): array
{
    $total = (int) $r['lesson_count'];
    $done  = (int) $r['done'];
    return [
        'id'            => $r['slug'],
        'courseId'      => (int) $r['id'],
        'name'          => $r['title'],
        'short'         => $r['short_title'],
        'description'   => $r['description'],
        'kind'          => $r['kind'],
        'level'         => ucfirst($r['level']),
        'published'     => (bool) $r['is_published'],
        'modules'       => (int) $r['module_count'],
        'total'         => $total,
        'completed'     => $done,
        'progress'      => pct($done, $total),
        'minutes'       => (int) $r['est_minutes'],
        'enrolled'      => (bool) $r['enrolled'],
        'courseCompleted' => (bool) $r['completed'],
    ];
}

/** All lessons of a course in learning order. */
function ordered_lessons(int $courseId): array
{
    $st = db()->prepare(
        'SELECT l.id, l.title, l.summary, l.estimated_minutes, l.module_id, m.title AS module_title
         FROM lessons l JOIN course_modules m ON m.id = l.module_id
         WHERE l.course_id = ?
         ORDER BY m.sort_order, m.id, l.sort_order, l.id'
    );
    $st->execute([$courseId]);
    return $st->fetchAll();
}

/** [lessonId => 'completed'|'in_progress'] for one learner in one course. */
function lesson_statuses(int $userId, int $courseId): array
{
    $st = db()->prepare('SELECT lesson_id, status FROM lesson_progress WHERE user_id = ? AND course_id = ?');
    $st->execute([$userId, $courseId]);
    $out = [];
    foreach ($st->fetchAll() as $r) $out[(int) $r['lesson_id']] = $r['status'];
    return $out;
}

/** First lesson (in order) this learner has not completed, or null when the course is finished / empty. */
function next_open_lesson(array $lessons, array $statuses): ?array
{
    foreach ($lessons as $l) {
        if (($statuses[(int) $l['id']] ?? '') !== 'completed') return $l;
    }
    return null;
}

/** Course row for a learner; unpublished courses only if the caller may read drafts. null = not found / not allowed. */
function find_course(string $ref, bool $canSeeDrafts): ?array
{
    $st = db()->prepare('SELECT * FROM courses WHERE ' . (ctype_digit($ref) ? 'id' : 'slug') . ' = ? LIMIT 1');
    $st->execute([$ref]);
    $c = $st->fetch();
    if (!$c || (!$c['is_published'] && !$canSeeDrafts)) return null;
    return $c;
}

function pref_row(int $userId): array
{
    $st = db()->prepare('SELECT * FROM user_preferences WHERE user_id = ?');
    $st->execute([$userId]);
    $r = $st->fetch();
    if (!$r) {
        db()->prepare('INSERT IGNORE INTO user_preferences (user_id) VALUES (?)')->execute([$userId]);
        $st->execute([$userId]);
        $r = $st->fetch();
    }
    return $r;
}
