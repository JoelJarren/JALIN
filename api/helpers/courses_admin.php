<?php
declare(strict_types=1);

require_once __DIR__ . '/learning.php';

const COURSE_MAX_MODULES = 30;
const COURSE_MAX_LESSONS_PER_MODULE = 60;

function int_or_null(mixed $v): ?int
{
    if (is_int($v)) return $v > 0 ? $v : null;
    if (is_string($v) && ctype_digit($v) && (int) $v > 0) return (int) $v;
    return null;
}

/**
 * Validate and clean a course payload (create and update share it). Answers 422 itself with a readable message.
 *   { title, shortTitle?, description?, kind, level, published, modules: [ { id?, title, description?, lessons: [ { id?, title, summary?, minutes?, content? } ] } ] }
 */
function parse_course_payload(array $in): array
{
    $fail = fn(string $msg, string $field = '') => json_error(422, 'validation_failed', $msg, $field !== '' ? [$field => $msg] : []);

    $title = clean_text(field_string($in, 'title') ?? '');
    if (str_len($title) < 3 || str_len($title) > 120) $fail('The course title needs 3 to 120 characters.', 'title');
    $short = clean_text(field_string($in, 'shortTitle') ?? '');
    if ($short === '') $short = mb_substr($title, 0, 30);
    if (str_len($short) > 30) $fail('The short name can have at most 30 characters.', 'shortTitle');
    $desc = clean_text(field_string($in, 'description') ?? '', true);
    if (str_len($desc) > 500) $fail('The description can have at most 500 characters.', 'description');
    $kind = $in['kind'] ?? 'spoken';
    if (!is_in($kind, ['sign', 'spoken'])) $fail('Choose sign or spoken for the language type.', 'kind');
    $level = $in['level'] ?? 'beginner';
    if (!is_in($level, ['beginner', 'intermediate', 'advanced'])) $fail('Choose a valid level.', 'level');
    $published = ($in['published'] ?? false) === true;

    $modulesIn = $in['modules'] ?? [];
    if (!is_array($modulesIn) || !array_is_list($modulesIn)) $fail('Modules must be a list.', 'modules');
    if (count($modulesIn) > COURSE_MAX_MODULES) $fail('A course can have at most ' . COURSE_MAX_MODULES . ' modules.', 'modules');

    $modules = [];
    $lessonTotal = 0;
    foreach ($modulesIn as $mi => $m) {
        $n = $mi + 1;
        if (!is_array($m)) $fail("Module $n is not valid.");
        $mt = clean_text(field_string($m, 'title') ?? '');
        if (str_len($mt) < 2 || str_len($mt) > 120) $fail("Module $n needs a title of 2 to 120 characters.", "modules.$mi.title");
        $md = clean_text(field_string($m, 'description') ?? '');
        if (str_len($md) > 300) $fail("Module $n: the description can have at most 300 characters.", "modules.$mi.description");
        $lessonsIn = $m['lessons'] ?? [];
        if (!is_array($lessonsIn) || !array_is_list($lessonsIn)) $fail("Module $n: lessons must be a list.");
        if (count($lessonsIn) > COURSE_MAX_LESSONS_PER_MODULE) $fail("Module $n can have at most " . COURSE_MAX_LESSONS_PER_MODULE . ' lessons.');
        $lessons = [];
        foreach ($lessonsIn as $li => $l) {
            $ln = $li + 1;
            if (!is_array($l)) $fail("Module $n, lesson $ln is not valid.");
            $lt = clean_text(field_string($l, 'title') ?? '');
            if (str_len($lt) < 2 || str_len($lt) > 120) $fail("Module $n, lesson $ln needs a title of 2 to 120 characters.", "modules.$mi.lessons.$li.title");
            $ls = clean_text(field_string($l, 'summary') ?? '');
            if (str_len($ls) > 300) $fail("Module $n, lesson $ln: the summary can have at most 300 characters.");
            $lc = clean_text(field_string($l, 'content') ?? '', true);
            if (str_len($lc) > 20000) $fail("Module $n, lesson $ln: the content can have at most 20,000 characters.");
            $minutes = $l['minutes'] ?? 8;
            if (is_string($minutes) && ctype_digit($minutes)) $minutes = (int) $minutes;
            if (!is_int($minutes) || $minutes < 1 || $minutes > 120) $fail("Module $n, lesson $ln: minutes must be between 1 and 120.", "modules.$mi.lessons.$li.minutes");
            $lessons[] = ['id' => int_or_null($l['id'] ?? null), 'title' => $lt, 'summary' => $ls, 'content' => $lc, 'minutes' => $minutes];
            $lessonTotal++;
        }
        $modules[] = ['id' => int_or_null($m['id'] ?? null), 'title' => $mt, 'description' => $md, 'lessons' => $lessons];
    }
    if ($published && $lessonTotal < 1) $fail('A published course needs at least one lesson. Add one, or save it as a draft.', 'modules');

    return ['title' => $title, 'short' => $short, 'description' => $desc, 'kind' => $kind, 'level' => $level,
            'published' => $published, 'modules' => $modules];
}

/**
 * Write modules and lessons for a course inside the caller's transaction.
 * Existing ids are updated in place (so learners keep their progress), new ones are inserted,
 * and anything missing from the payload is deleted. Ids that do not belong to this course are rejected.
 */
function sync_course_structure(PDO $pdo, int $courseId, array $modules): void
{
    $st = $pdo->prepare('SELECT id FROM course_modules WHERE course_id = ?');
    $st->execute([$courseId]);
    $haveModules = array_map('intval', $st->fetchAll(PDO::FETCH_COLUMN));
    $st = $pdo->prepare('SELECT id FROM lessons WHERE course_id = ?');
    $st->execute([$courseId]);
    $haveLessons = array_map('intval', $st->fetchAll(PDO::FETCH_COLUMN));

    $keepModules = [];
    $keepLessons = [];
    foreach ($modules as $m) {
        if ($m['id'] !== null) {
            if (!in_array($m['id'], $haveModules, true)) json_error(422, 'validation_failed', 'A module in the request does not belong to this course.');
            $keepModules[] = $m['id'];
        }
        foreach ($m['lessons'] as $l) {
            if ($l['id'] !== null) {
                if (!in_array($l['id'], $haveLessons, true)) json_error(422, 'validation_failed', 'A lesson in the request does not belong to this course.');
                $keepLessons[] = $l['id'];
            }
        }
    }
    if (count($keepModules) !== count(array_unique($keepModules)) || count($keepLessons) !== count(array_unique($keepLessons))) {
        json_error(422, 'validation_failed', 'The same module or lesson appears twice in the request.');
    }

    foreach (array_diff($haveLessons, $keepLessons) as $id) $pdo->prepare('DELETE FROM lessons WHERE id = ?')->execute([$id]);
    foreach (array_diff($haveModules, $keepModules) as $id) $pdo->prepare('DELETE FROM course_modules WHERE id = ?')->execute([$id]);

    foreach ($modules as $mi => $m) {
        if ($m['id'] !== null) {
            $pdo->prepare('UPDATE course_modules SET title = ?, description = ?, sort_order = ? WHERE id = ? AND course_id = ?')
                ->execute([$m['title'], $m['description'], $mi, $m['id'], $courseId]);
            $moduleId = $m['id'];
        } else {
            $pdo->prepare('INSERT INTO course_modules (course_id, title, description, sort_order) VALUES (?, ?, ?, ?)')
                ->execute([$courseId, $m['title'], $m['description'], $mi]);
            $moduleId = (int) $pdo->lastInsertId();
        }
        foreach ($m['lessons'] as $li => $l) {
            if ($l['id'] !== null) {
                $pdo->prepare('UPDATE lessons SET module_id = ?, title = ?, summary = ?, content = ?, estimated_minutes = ?, sort_order = ? WHERE id = ? AND course_id = ?')
                    ->execute([$moduleId, $l['title'], $l['summary'], $l['content'], $l['minutes'], $li, $l['id'], $courseId]);
            } else {
                $pdo->prepare('INSERT INTO lessons (module_id, course_id, title, summary, content, estimated_minutes, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)')
                    ->execute([$moduleId, $courseId, $l['title'], $l['summary'], $l['content'], $l['minutes'], $li]);
            }
        }
    }
}

/**
 * Full course for the Learn page (lesson states for this learner) or the editor (lesson content included).
 */
function course_detail(array $c, int $userId, bool $withContent = false): array
{
    $row = courses_with_progress($userId, 'all', false, (int) $c['id'])[0] ?? null;
    if (!$row) throw new RuntimeException('Course vanished while loading');
    $card = course_card($row);

    $statuses = lesson_statuses($userId, (int) $c['id']);
    $next = next_open_lesson(ordered_lessons((int) $c['id']), $statuses);
    $nextId = $next ? (int) $next['id'] : null;

    $st = db()->prepare(
        'SELECT m.id AS mid, m.title AS mtitle, m.description AS mdesc,
                l.id AS lid, l.title, l.summary, l.estimated_minutes, l.content
         FROM course_modules m LEFT JOIN lessons l ON l.module_id = m.id
         WHERE m.course_id = ? ORDER BY m.sort_order, m.id, l.sort_order, l.id'
    );
    $st->execute([$c['id']]);
    $modules = [];
    foreach ($st->fetchAll() as $r) {
        $mid = (int) $r['mid'];
        if (!isset($modules[$mid])) $modules[$mid] = ['id' => $mid, 'title' => $r['mtitle'], 'description' => $r['mdesc'], 'lessons' => []];
        if ($r['lid'] === null) continue;
        $lid = (int) $r['lid'];
        $state = ($statuses[$lid] ?? '') === 'completed' ? 'done' : ($lid === $nextId ? 'now' : 'todo');
        $lesson = ['id' => $lid, 'title' => $r['title'], 'summary' => $r['summary'], 'minutes' => (int) $r['estimated_minutes'], 'state' => $state];
        if ($withContent) $lesson['content'] = (string) $r['content'];
        $modules[$mid]['lessons'][] = $lesson;
    }
    return $card + [
        'createdAt'    => iso_utc($c['created_at']),
        'nextLessonId' => $nextId,
        'moduleList'   => array_values($modules),
    ];
}
