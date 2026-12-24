<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/middleware/auth.php';
require_once dirname(__DIR__) . '/helpers/learning.php';

/**
 * GET  /profile/preferences.php   -> { learning, accessibility, settings }
 * POST /profile/preferences.php   { learning?, accessibility?, settings? }   Any subset; returns the saved preferences.
 * Languages are course slugs. They must be published courses.
 */
const COMM_OPTIONS = ['sign', 'text', 'speech', 'visual'];

function preferences_payload(int $uid): array
{
    $p = pref_row($uid);
    $main = null;
    if ($p['main_course_id'] !== null) {
        $st = db()->prepare('SELECT slug FROM courses WHERE id = ? AND is_published = 1');
        $st->execute([$p['main_course_id']]);
        $main = $st->fetchColumn() ?: null;
    }
    $st = db()->prepare('SELECT c.slug FROM user_course_interests i JOIN courses c ON c.id = i.course_id WHERE i.user_id = ? AND c.is_published = 1 ORDER BY c.slug');
    $st->execute([$uid]);
    return [
        'learning' => [
            'mainLanguage' => $main,
            'additionalLanguages' => array_map('strval', $st->fetchAll(PDO::FETCH_COLUMN)),
            'dailyGoalMinutes' => (int) $p['daily_goal_minutes'],
            'method' => $p['learning_method'],
        ],
        'accessibility' => [
            'captions' => $p['captions'],
            'visualNotifications' => (bool) $p['visual_notifications'],
            'communication' => $p['communication'] === '' ? [] : explode(',', $p['communication']),
        ],
        'settings' => [
            'text' => $p['text_size'], 'motion' => $p['reduce_motion'],
            'notif' => (bool) $p['notify_lessons'], 'remind' => (bool) $p['daily_reminder'],
        ],
    ];
}

require_method('GET', 'POST');
$u = require_auth();
$uid = (int) $u['id'];

if ($_SERVER['REQUEST_METHOD'] === 'GET') json_response(preferences_payload($uid));

$in = json_body();
$bad = fn(string $msg) => json_error(422, 'validation_failed', $msg);
$pdo = db();
pref_row($uid);   // make sure the row exists
$pdo->beginTransaction();
try {
    if (isset($in['learning'])) {
        $L = $in['learning'];
        if (!is_array($L)) $bad('Learning preferences are not valid.');
        if (array_key_exists('dailyGoalMinutes', $L)) {
            $g = $L['dailyGoalMinutes'];
            if (!is_int($g) || $g < 5 || $g > 90 || $g % 5 !== 0) $bad('Choose a daily goal between 5 and 90 minutes, in steps of 5.');
            $pdo->prepare('UPDATE user_preferences SET daily_goal_minutes = ? WHERE user_id = ?')->execute([$g, $uid]);
        }
        if (array_key_exists('method', $L)) {
            if (!is_in($L['method'], ['visual', 'interactive', 'reading', 'listening', 'mixed'])) $bad('Choose a valid learning method.');
            $pdo->prepare('UPDATE user_preferences SET learning_method = ? WHERE user_id = ?')->execute([$L['method'], $uid]);
        }
        $slugToId = function (string $slug) use ($bad): int {
            $st = db()->prepare('SELECT id FROM courses WHERE slug = ? AND is_published = 1');
            $st->execute([$slug]);
            $id = $st->fetchColumn();
            if ($id === false) $bad('One of the chosen languages is not available.');
            return (int) $id;
        };
        if (array_key_exists('mainLanguage', $L)) {
            $m = $L['mainLanguage'];
            if ($m !== null && $m !== '' && !is_string($m)) $bad('Choose a valid main language.');
            $pdo->prepare('UPDATE user_preferences SET main_course_id = ? WHERE user_id = ?')
                ->execute([($m === null || $m === '') ? null : $slugToId($m), $uid]);
        }
        if (array_key_exists('additionalLanguages', $L)) {
            $a = $L['additionalLanguages'];
            if (!is_array($a) || count($a) > 50) $bad('Choose valid additional languages.');
            $ids = [];
            foreach (array_unique(array_filter($a, 'is_string')) as $slug) $ids[] = $slugToId($slug);
            $pdo->prepare('DELETE FROM user_course_interests WHERE user_id = ?')->execute([$uid]);
            foreach ($ids as $id) $pdo->prepare('INSERT IGNORE INTO user_course_interests (user_id, course_id) VALUES (?, ?)')->execute([$uid, $id]);
        }
    }
    if (isset($in['accessibility'])) {
        $A = $in['accessibility'];
        if (!is_array($A)) $bad('Accessibility preferences are not valid.');
        if (array_key_exists('captions', $A)) {
            if (!is_in($A['captions'], ['always', 'audio', 'off'])) $bad('Choose a valid caption option.');
            $pdo->prepare('UPDATE user_preferences SET captions = ? WHERE user_id = ?')->execute([$A['captions'], $uid]);
        }
        if (array_key_exists('visualNotifications', $A)) {
            if (!is_bool($A['visualNotifications'])) $bad('Visual notifications must be on or off.');
            $pdo->prepare('UPDATE user_preferences SET visual_notifications = ? WHERE user_id = ?')->execute([(int) $A['visualNotifications'], $uid]);
        }
        if (array_key_exists('communication', $A)) {
            $c = $A['communication'];
            if (!is_array($c) || array_diff($c, COMM_OPTIONS)) $bad('Choose valid communication options.');
            $pdo->prepare('UPDATE user_preferences SET communication = ? WHERE user_id = ?')->execute([implode(',', array_values(array_unique($c))), $uid]);
        }
    }
    if (isset($in['settings'])) {
        $S = $in['settings'];
        if (!is_array($S)) $bad('Settings are not valid.');
        $map = ['text' => ['text_size', ['normal', 'large']], 'motion' => ['reduce_motion', ['system', 'reduce']]];
        foreach ($map as $key => [$col, $allowed]) {
            if (!array_key_exists($key, $S)) continue;
            if (!is_in($S[$key], $allowed)) $bad('One of the settings is not valid.');
            $pdo->prepare("UPDATE user_preferences SET $col = ? WHERE user_id = ?")->execute([$S[$key], $uid]);   // $col is from the fixed map above
        }
        foreach (['notif' => 'notify_lessons', 'remind' => 'daily_reminder'] as $key => $col) {
            if (!array_key_exists($key, $S)) continue;
            if (!is_bool($S[$key])) $bad('One of the settings is not valid.');
            $pdo->prepare("UPDATE user_preferences SET $col = ? WHERE user_id = ?")->execute([(int) $S[$key], $uid]);
        }
    }
    $pdo->commit();
} catch (Throwable $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    throw $e;
}
json_response(preferences_payload($uid));
