<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/middleware/admin.php';
require_once dirname(__DIR__) . '/helpers/user.php';
require_once dirname(__DIR__) . '/helpers/activity.php';

/** POST /admin/user-role.php   { userId, role: superadmin|admin|user }   Needs user.change_role (superadmin only). Promote or demote. */
require_method('POST');
$me = require_permission('user.change_role');
$in = json_body();
$id = is_int($in['userId'] ?? null) ? $in['userId'] : 0;
$role = $in['role'] ?? null;
if ($id < 1 || !is_in($role, ALL_ROLES)) json_error(422, 'validation_failed', 'Send a userId and a role of superadmin, admin or user.');
if ($id === (int) $me['id']) json_error(409, 'self_change', 'You cannot change your own role. Ask another superadmin.');

$pdo = db();
$pdo->beginTransaction();
$st = $pdo->prepare('SELECT u.id, r.slug AS role FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = ? FOR UPDATE');
$st->execute([$id]);
$target = $st->fetch();
if (!$target) { $pdo->rollBack(); json_error(404, 'not_found', 'That user was not found.'); }
if ($target['role'] !== $role) {
    $pdo->prepare('UPDATE users SET role_id = ? WHERE id = ?')->execute([role_id_for($role), $id]);
    $names = ['superadmin' => 'Superadmin', 'admin' => 'Admin', 'user' => 'User'];
    notify($id, 'unlock', 'Your role changed', 'Your role is now ' . $names[$role] . '.');
    app_log("Role of user $id changed {$target['role']} -> $role by user {$me['id']}");
}
$pdo->commit();
json_response(['ok' => true, 'userId' => $id, 'role' => $role]);
