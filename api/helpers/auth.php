<?php
declare(strict_types=1);

/** Fixed bcrypt hash used to spend the same time when an email is unknown (stops timing-based account discovery). */
const DUMMY_PASSWORD_HASH = '$2y$10$GTBlT7vhKLvU73qOXMNjIeB.kvO5XntOOBwZAkuOvD/bv9JVj82Iu';

/** Short fingerprint of the stored password hash. If the password changes, every older session stops matching. */
function auth_stamp(string $passwordHash): string
{
    return substr(hash_hmac('sha256', $passwordHash, app_secret()), 0, 20);
}

function session_cookie_options(int $expires): array
{
    return ['expires' => $expires, 'path' => '/', 'secure' => is_https(), 'httponly' => true, 'samesite' => 'Lax'];
}

/** Start an authenticated session. Always regenerates the session id (prevents session fixation). */
function session_login(int $userId, string $passwordHash, bool $remember): void
{
    start_session();
    $ttl = (int) config($remember ? 'app.session_ttl_remember' : 'app.session_ttl');
    session_regenerate_id(true);
    $_SESSION = ['uid' => $userId, 'stamp' => auth_stamp($passwordHash), 'exp' => time() + $ttl, 'remember' => $remember];
    // "Remember me" = persistent cookie; otherwise a browser-session cookie. The server-side expiry applies to both.
    setcookie(session_name(), session_id(), session_cookie_options($remember ? time() + $ttl : 0));
    db()->prepare('UPDATE users SET last_login_at = NOW() WHERE id = ?')->execute([$userId]);
}

function session_logout(): void
{
    start_session();
    $_SESSION = [];
    if (session_status() === PHP_SESSION_ACTIVE) session_destroy();
    setcookie(session_name(), '', session_cookie_options(time() - 3600));
}

/** The signed-in user's row, or null. Re-checks the database on every request (suspension / password change take effect at once). */
function auth_user(): ?array
{
    if (empty($_COOKIE[(string) config('app.session_name')])) return null;   // do not create sessions for anonymous callers
    start_session();
    $uid = $_SESSION['uid'] ?? null;
    if (!is_int($uid) || ($_SESSION['exp'] ?? 0) < time()) {
        return null;
    }
    // The role is read from the database on every request, so a role change or suspension applies immediately.
    $st = db()->prepare(
        'SELECT u.id, u.email, u.password_hash, r.slug AS role, u.status, u.email_verified_at
         FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = ?'
    );
    $st->execute([$uid]);
    $u = $st->fetch();
    if (!$u || $u['status'] !== 'active' || $u['email_verified_at'] === null
        || !hash_equals(auth_stamp($u['password_hash']), (string) ($_SESSION['stamp'] ?? ''))) {
        return null;
    }
    unset($u['password_hash']);
    return $u;
}
