<?php
declare(strict_types=1);

require_once __DIR__ . '/rbac.php';

function find_user_by_email(string $email): ?array
{
    $st = db()->prepare(
        'SELECT u.id, u.email, u.password_hash, r.slug AS role, u.status, u.email_verified_at, u.created_at
         FROM users u JOIN roles r ON r.id = u.role_id WHERE u.email = ? LIMIT 1'
    );
    $st->execute([$email]);
    return $st->fetch() ?: null;
}

function iso_utc(?string $dt): ?string
{
    if ($dt === null) return null;
    return gmdate('Y-m-d\TH:i:s.000\Z', (int) strtotime($dt . ' UTC'));
}

/** Avatar in the shape js/avatar.js expects. null = initials on the default background. */
function avatar_payload(array $p, int $userId): ?array
{
    if ($p['avatar_type'] === 'initials' && $p['avatar_bg'] === 'blue') return null;
    $a = ['type' => $p['avatar_type'], 'bg' => $p['avatar_bg']];
    if ($p['avatar_type'] === 'preset') $a['preset'] = $p['avatar_preset'];
    if ($p['avatar_type'] === 'photo') {
        $st = db()->prepare('SELECT mime_type, data FROM user_avatar_photos WHERE user_id = ?');
        $st->execute([$userId]);
        $ph = $st->fetch();
        if ($ph) {
            $a['photo'] = 'data:' . $ph['mime_type'] . ';base64,' . base64_encode($ph['data']);
        } else {
            $a = ['type' => 'initials', 'bg' => $p['avatar_bg']];
        }
    }
    return $a;
}

/** The user object returned by GET /user/me.php and after login / verification. */
function user_payload(int $userId): array
{
    $st = db()->prepare(
        'SELECT u.id, u.email, u.email_verified_at, u.created_at, r.slug AS role, r.name AS role_name,
                p.display_name, p.bio, p.avatar_type, p.avatar_bg, p.avatar_preset
         FROM users u JOIN roles r ON r.id = u.role_id JOIN user_profiles p ON p.user_id = u.id WHERE u.id = ?'
    );
    $st->execute([$userId]);
    $r = $st->fetch();
    if (!$r) throw new RuntimeException('User profile missing');
    $parts = preg_split('/\s+/u', trim($r['display_name']));
    return [
        'id'            => (int) $r['id'],
        'name'          => $r['display_name'],
        'firstName'     => $parts[0] ?: $r['display_name'],
        'email'         => $r['email'],
        'bio'           => $r['bio'],
        'emailVerified' => $r['email_verified_at'] !== null,
        'createdAt'     => iso_utc($r['created_at']),
        'avatar'        => avatar_payload($r, $userId),
        // The UI uses these only to decide which menu items to show. Every endpoint re-checks on the server.
        'role'          => $r['role'],
        'roleName'      => $r['role_name'],
        'permissions'   => role_permissions($r['role']),
    ];
}
