<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/middleware/admin.php';
require_once dirname(__DIR__) . '/helpers/user.php';

/** GET /admin/users.php?q=&role=&page=1   Needs user.manage (superadmin only). 25 per page. */
require_method('GET');
$me = require_permission('user.manage');
$per = 25;
$page = isset($_GET['page']) && ctype_digit((string) $_GET['page']) ? max(1, (int) $_GET['page']) : 1;
$where = ['1 = 1'];
$args = [];
$q = is_string($_GET['q'] ?? null) ? trim($_GET['q']) : '';
if ($q !== '') {
    $like = '%' . str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], mb_substr($q, 0, 80)) . '%';
    $where[] = '(u.email LIKE ? OR p.display_name LIKE ?)';
    array_push($args, $like, $like);
}
$role = $_GET['role'] ?? '';
if (is_string($role) && in_array($role, ALL_ROLES, true)) { $where[] = 'r.slug = ?'; $args[] = $role; }
$w = implode(' AND ', $where);

$st = db()->prepare("SELECT COUNT(*) FROM users u JOIN roles r ON r.id = u.role_id JOIN user_profiles p ON p.user_id = u.id WHERE $w");
$st->execute($args);
$total = (int) $st->fetchColumn();

$st = db()->prepare(
    "SELECT u.id, u.email, u.status, u.created_at, u.last_login_at, r.slug AS role, p.display_name,
            (SELECT COUNT(*) FROM enrollments e WHERE e.user_id = u.id) AS courses,
            (SELECT COUNT(*) FROM lesson_progress lp WHERE lp.user_id = u.id AND lp.status = 'completed') AS lessons
     FROM users u JOIN roles r ON r.id = u.role_id JOIN user_profiles p ON p.user_id = u.id
     WHERE $w ORDER BY u.created_at DESC, u.id DESC LIMIT $per OFFSET " . (($page - 1) * $per)
);
$st->execute($args);
json_response([
    'total' => $total, 'page' => $page, 'perPage' => $per, 'me' => (int) $me['id'],
    'users' => array_map(fn($r) => [
        'id' => (int) $r['id'], 'name' => $r['display_name'], 'email' => $r['email'], 'role' => $r['role'], 'status' => $r['status'],
        'createdAt' => iso_utc($r['created_at']), 'lastLoginAt' => iso_utc($r['last_login_at']),
        'courses' => (int) $r['courses'], 'lessons' => (int) $r['lessons'],
    ], $st->fetchAll()),
]);
