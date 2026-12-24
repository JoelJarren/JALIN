<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/middleware/auth.php';

/** POST /translator/phrase-delete.php   { id }   Deletes one of the user's OWN saved phrases. */
require_method('POST');
$u = require_auth();
$id = is_int(json_body()['id'] ?? null) ? json_body()['id'] : 0;
if ($id < 1) json_error(422, 'validation_failed', 'Say which phrase to remove.');
db()->prepare('DELETE FROM saved_phrases WHERE id = ? AND user_id = ?')->execute([$id, $u['id']]);
json_response(['ok' => true]);
