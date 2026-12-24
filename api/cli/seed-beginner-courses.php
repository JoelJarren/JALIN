<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }

$courses = require dirname(__DIR__, 2) . '/database/beginner_courses.php';
$apply = in_array('--apply', $argv, true);
$slugs = ['English Beginner' => 'english-beginner', 'Arabic Beginner' => 'arabic-beginner',
    'BISINDO Beginner' => 'bisindo-beginner', 'Indonesian Beginner' => 'indonesian-beginner'];

try {
    $c = require dirname(__DIR__) . '/config/database.php';
    $pdo = new PDO("mysql:host={$c['host']};port={$c['port']};dbname={$c['name']};charset=utf8mb4",
        $c['user'], $c['pass'], [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_TIMEOUT => 4]);
    $exists = $pdo->prepare('SELECT id FROM courses WHERE slug = ?');
    $insertCourse = $pdo->prepare('INSERT INTO courses (slug, title, short_title, description, kind, level, is_published) VALUES (?, ?, ?, ?, ?, ?, ?)');
    $insertModule = $pdo->prepare('INSERT INTO course_modules (course_id, title, description, sort_order) VALUES (?, ?, ?, ?)');
    $insertLesson = $pdo->prepare('INSERT INTO lessons (module_id, course_id, title, summary, content, sort_order, estimated_minutes) VALUES (?, ?, ?, ?, ?, ?, ?)');
    if ($apply) $pdo->beginTransaction();
    foreach ($courses as $course) {
        $slug = $slugs[$course['title']];
        $exists->execute([$slug]);
        if ($exists->fetchColumn() !== false) {
            echo "Skipped existing course: {$course['title']}\n";
            continue;
        }
        $count = array_sum(array_map(fn($m) => count($m[2]), $course['modules']));
        echo ($apply ? 'Adding' : 'Would add') . " {$course['title']} (" . count($course['modules']) . " modules, $count lessons, " .
            ($course['published'] ? 'published' : 'draft') . ")\n";
        if (!$apply) continue;
        $insertCourse->execute([$slug, $course['title'], $course['shortTitle'], $course['description'], $course['kind'], 'beginner', (int) $course['published']]);
        $courseId = (int) $pdo->lastInsertId();
        foreach ($course['modules'] as $mi => [$title, $description, $lessons]) {
            $insertModule->execute([$courseId, $title, $description, $mi]);
            $moduleId = (int) $pdo->lastInsertId();
            foreach ($lessons as $li => [$lessonTitle, $explanation, $practice]) {
                $summary = mb_substr($explanation, 0, 280);
                $content = $explanation . "\n\nPractice\n" . $practice;
                $insertLesson->execute([$moduleId, $courseId, $lessonTitle, $summary, $content, $li, 8]);
            }
        }
    }
    if ($apply) { $pdo->commit(); echo "Course content committed.\n"; }
    else echo "Preview only. Run with --apply to add the courses.\n";
} catch (Throwable $e) {
    if (isset($pdo) && $pdo->inTransaction()) $pdo->rollBack();
    fwrite(STDERR, "Could not seed courses: " . $e->getMessage() . "\n");
    exit(1);
}
