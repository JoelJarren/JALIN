<?php
declare(strict_types=1);

/**
 * Database-backed rate limiting. Keys are hashed (HMAC), so no raw emails or IPs are stored.
 *   throttle()        check + record, answers 429 itself when the limit is reached
 *   throttle_allow()  check + record, returns false instead of answering
 *   throttle_check() / throttle_hit()  split form (used for "count only failures")
 */
function throttle_key(string $key): string
{
    return hash_hmac('sha256', mb_strtolower($key, 'UTF-8'), app_secret());
}

/** Seconds until another attempt is allowed, or 0 when under the limit. */
function throttle_wait(string $action, string $key, int $max, int $windowSec): int
{
    $st = db()->prepare(
        'SELECT COUNT(*) AS n, MIN(created_at) AS oldest FROM auth_attempts
         WHERE action = ? AND key_hash = ? AND created_at > (NOW() - INTERVAL ? SECOND)'
    );
    $st->execute([$action, throttle_key($key), $windowSec]);
    $row = $st->fetch();
    if ((int) $row['n'] < $max) return 0;
    $elapsed = time() - (int) strtotime($row['oldest'] . ' UTC');
    return max(1, $windowSec - $elapsed);
}

function throttle_hit(string $action, string $key): void
{
    db()->prepare('INSERT INTO auth_attempts (action, key_hash) VALUES (?, ?)')->execute([$action, throttle_key($key)]);
    if (random_int(1, 50) === 1) {   // opportunistic clean-up of old rows
        db()->exec('DELETE FROM auth_attempts WHERE created_at < (NOW() - INTERVAL 2 DAY)');
    }
}

function throttle_clear(string $action, string $key): void
{
    db()->prepare('DELETE FROM auth_attempts WHERE action = ? AND key_hash = ?')->execute([$action, throttle_key($key)]);
}

function throttle_check(string $action, string $key, int $max, int $windowSec): void
{
    $wait = throttle_wait($action, $key, $max, $windowSec);
    if ($wait > 0) {
        header('Retry-After: ' . $wait);
        $msg = $wait >= 90 ? 'Too many attempts. Please try again in ' . (int) ceil($wait / 60) . ' minutes.'
                           : 'Too many attempts. Please try again in ' . $wait . ' seconds.';
        json_error(429, 'rate_limited', $msg);
    }
}

function throttle(string $action, string $key, int $max, int $windowSec): void
{
    throttle_check($action, $key, $max, $windowSec);
    throttle_hit($action, $key);
}

function throttle_allow(string $action, string $key, int $max, int $windowSec): bool
{
    if (throttle_wait($action, $key, $max, $windowSec) > 0) return false;
    throttle_hit($action, $key);
    return true;
}
