<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/middleware/auth.php';
require_once dirname(__DIR__) . '/helpers/activity.php';

/** GET /translator/phrases.php -> saved phrases (newest first).  POST { phrase } -> saves one (max 8 kept, oldest dropped). */
const MAX_PHRASES = 8;
function phrase_list(int $uid): array
{
    $st = db()->prepare('SELECT id, phrase FROM saved_phrases WHERE user_id = ? ORDER BY id DESC LIMIT ' . MAX_PHRASES);
    $st->execute([$uid]);
    return array_map(fn($r) => ['id' => (int) $r['id'], 'phrase' => $r['phrase']], $st->fetchAll());
}
require_method('GET', 'POST');
$u = require_auth();
$uid = (int) $u['id'];
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $p = clean_text(field_string(json_body(), 'phrase') ?? '');
    if ($p === '' || str_len($p) > 60) json_error(422, 'validation_failed', 'A phrase needs 1 to 60 characters.');
    db()->prepare('INSERT IGNORE INTO saved_phrases (user_id, phrase) VALUES (?, ?)')->execute([$uid, $p]);
    db()->prepare('DELETE FROM saved_phrases WHERE user_id = ? AND id NOT IN (SELECT id FROM (SELECT id FROM saved_phrases WHERE user_id = ? ORDER BY id DESC LIMIT ' . MAX_PHRASES . ') keep)')->execute([$uid, $uid]);
    log_activity($uid, 'translator_saved', $p, 'Saved in translator');
}
json_response(['phrases' => phrase_list($uid)]);
