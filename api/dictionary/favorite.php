<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/middleware/auth.php';

/** POST /dictionary/favorite.php   { signId, favorite: bool } */
require_method('POST');
$u = require_auth();
$in = json_body();
$id = is_int($in['signId'] ?? null) ? $in['signId'] : 0;
if ($id < 1 || !is_bool($in['favorite'] ?? null)) json_error(422, 'validation_failed', 'Send a signId and favorite true or false.');
$ex = db()->prepare('SELECT 1 FROM dictionary_signs WHERE id = ?');
$ex->execute([$id]);
if (!$ex->fetchColumn()) json_error(404, 'not_found', 'That sign was not found.');
if ($in['favorite']) db()->prepare('INSERT IGNORE INTO user_sign_favorites (user_id, sign_id) VALUES (?, ?)')->execute([$u['id'], $id]);
else db()->prepare('DELETE FROM user_sign_favorites WHERE user_id = ? AND sign_id = ?')->execute([$u['id'], $id]);
json_response(['ok' => true, 'signId' => $id, 'favorite' => $in['favorite']]);
