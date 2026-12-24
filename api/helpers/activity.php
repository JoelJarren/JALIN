<?php
declare(strict_types=1);

/** Append one row to the user's activity feed. Titles are snapshots so history survives renames and deletes. */
function log_activity(int $userId, string $type, string $title, string $meta = '', ?int $courseId = null, ?int $lessonId = null): void
{
    db()->prepare('INSERT INTO user_activities (user_id, type, title, meta, course_id, lesson_id) VALUES (?, ?, ?, ?, ?, ?)')
        ->execute([$userId, $type, mb_substr($title, 0, 160), mb_substr($meta, 0, 160), $courseId, $lessonId]);
}

/** Bell notification. $icon: unlock | flame | check | mail. */
function notify(int $userId, string $icon, string $title, string $message): void
{
    db()->prepare('INSERT INTO notifications (user_id, icon, title, message) VALUES (?, ?, ?, ?)')
        ->execute([$userId, $icon, mb_substr($title, 0, 120), mb_substr($message, 0, 300)]);
}
