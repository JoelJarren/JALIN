<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/middleware/auth.php';

/** GET /dictionary/signs.php   All dictionary signs with this user's favourites. */
require_method('GET');
$u = require_auth();
$st = db()->prepare('SELECT s.id, s.word, s.topic, (f.user_id IS NOT NULL) AS fav FROM dictionary_signs s LEFT JOIN user_sign_favorites f ON f.sign_id = s.id AND f.user_id = ? ORDER BY s.topic, s.word');
$st->execute([$u['id']]);
json_response(['signs' => array_map(fn($r) => ['id' => (int) $r['id'], 'word' => $r['word'], 'topic' => $r['topic'], 'favorite' => (bool) $r['fav']], $st->fetchAll())]);
