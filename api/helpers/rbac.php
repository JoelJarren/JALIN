<?php
declare(strict_types=1);

/**
 * Role-based access control. The role -> permission matrix lives in the database (roles, permissions,
 * role_permissions); nothing is decided by the browser. Endpoints call require_permission('...').
 */

const ROLE_SUPERADMIN = 'superadmin';
const ROLE_ADMIN      = 'admin';
const ROLE_USER       = 'user';
const ALL_ROLES       = [ROLE_SUPERADMIN, ROLE_ADMIN, ROLE_USER];

/** Permission slugs granted to a role (cached per request). */
function role_permissions(string $role): array
{
    static $cache = [];
    if (!isset($cache[$role])) {
        $st = db()->prepare(
            'SELECT p.slug FROM roles r
             JOIN role_permissions rp ON rp.role_id = r.id
             JOIN permissions p ON p.id = rp.permission_id
             WHERE r.slug = ? ORDER BY p.slug'
        );
        $st->execute([$role]);
        $cache[$role] = array_map('strval', $st->fetchAll(PDO::FETCH_COLUMN));
    }
    return $cache[$role];
}

function user_can(array $user, string $permission): bool
{
    return in_array($permission, role_permissions((string) $user['role']), true);
}

function role_id_for(string $slug): int
{
    $st = db()->prepare('SELECT id FROM roles WHERE slug = ?');
    $st->execute([$slug]);
    $id = $st->fetchColumn();
    if ($id === false) throw new InvalidArgumentException('Unknown role');
    return (int) $id;
}
