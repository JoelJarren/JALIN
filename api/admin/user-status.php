<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/middleware/admin.php';

/** POST /admin/user-status.php   { userId, status: active|suspended }   Needs user.manage. A suspended user is signed out on their next request. */
require_method('POST');
$me = require_permission('user.manage');
$in = json_body();
$id = is_int($in['userId'] ?? null) ? $in['userId'] : 0;
$status = $in['status'] ?? null;
if ($id < 1 || !is_in($status, ['active', 'suspended'])) json_error(422, 'validation_failed', 'Send a userId and a status of active or suspended.');
if ($id === (int) $me['id']) json_error(409, 'self_change', 'You cannot suspend your own account.');
$st = db()->prepare('UPDATE users SET status = ? WHERE id = ?');
$st->execute([$status, $id]);
$exists = db()->prepare('SELECT 1 FROM users WHERE id = ?');
$exists->execute([$id]);
if (!$exists->fetchColumn()) json_error(404, 'not_found', 'That user was not found.');
app_log("Status of user $id set to $status by user {$me['id']}");
json_response(['ok' => true, 'userId' => $id, 'status' => $status]);
