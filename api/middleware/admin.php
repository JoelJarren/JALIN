<?php
declare(strict_types=1);

require_once __DIR__ . '/auth.php';
require_once dirname(__DIR__) . '/helpers/rbac.php';

/**
 * Use at the top of any endpoint that needs a specific permission.
 *   401 when nobody is signed in, 403 when the signed-in role lacks the permission.
 * Returns the signed-in user row (id, email, role, status, ...).
 */
function require_permission(string $permission): array
{
    $u = require_auth();
    if (!user_can($u, $permission)) {
        app_log('Denied ' . $permission . ' for user ' . $u['id'] . ' (' . $u['role'] . ') on ' . ($_SERVER['REQUEST_URI'] ?? '?'));
        json_error(403, 'forbidden', 'You do not have permission to do that.');
    }
    return $u;
}
