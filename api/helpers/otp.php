<?php
declare(strict_types=1);

const OTP_TTL_MINUTES  = 15;
const OTP_MAX_ATTEMPTS = 5;

function app_secret(): string
{
    $s = (string) config('app.secret');
    if (strlen($s) < 32) {
        throw new RuntimeException('APP_SECRET is missing or too short. Set a random 32+ character value in api/.env.');
    }
    return $s;
}

/** Whitelisted table per purpose (never built from user input). */
function otp_table(string $purpose): string
{
    return match ($purpose) {
        'verify' => 'email_verification_codes',
        'reset'  => 'password_reset_tokens',
        default  => throw new InvalidArgumentException('Unknown OTP purpose'),
    };
}

function otp_hash(string $purpose, int $userId, string $code): string
{
    return hash_hmac('sha256', $purpose . ':' . $userId . ':' . $code, app_secret());
}

/** Create a new 6-digit code (older unused codes stop working). Only a keyed hash is stored. */
function otp_issue(string $purpose, int $userId): string
{
    $table = otp_table($purpose);
    $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
    $pdo = db();
    $pdo->beginTransaction();
    $pdo->prepare("UPDATE `$table` SET consumed_at = NOW() WHERE user_id = ? AND consumed_at IS NULL")->execute([$userId]);
    $pdo->prepare("INSERT INTO `$table` (user_id, code_hash, expires_at) VALUES (?, ?, NOW() + INTERVAL " . OTP_TTL_MINUTES . ' MINUTE)')
        ->execute([$userId, otp_hash($purpose, $userId, $code)]);
    $pdo->commit();
    return $code;
}

/**
 * Check a submitted code. Returns 'ok' | 'invalid' | 'expired' | 'locked'.
 * A correct code is consumed atomically (one-time use). Wrong guesses are counted and persist.
 */
function otp_check(string $purpose, int $userId, string $code): string
{
    $table = otp_table($purpose);
    $pdo = db();
    $st = $pdo->prepare(
        "SELECT id, code_hash, attempts, (expires_at <= NOW()) AS expired FROM `$table`
         WHERE user_id = ? AND consumed_at IS NULL ORDER BY id DESC LIMIT 1"
    );
    $st->execute([$userId]);
    $row = $st->fetch();
    if (!$row) return 'invalid';
    if ((int) $row['expired'] === 1) return 'expired';
    if ((int) $row['attempts'] >= OTP_MAX_ATTEMPTS) return 'locked';

    $good = preg_match('/^\d{6}$/', $code) === 1 && hash_equals($row['code_hash'], otp_hash($purpose, $userId, $code));
    if (!$good) {
        $pdo->prepare("UPDATE `$table` SET attempts = attempts + 1 WHERE id = ?")->execute([$row['id']]);
        return ((int) $row['attempts'] + 1 >= OTP_MAX_ATTEMPTS) ? 'locked' : 'invalid';
    }
    $use = $pdo->prepare("UPDATE `$table` SET consumed_at = NOW() WHERE id = ? AND consumed_at IS NULL");
    $use->execute([$row['id']]);
    return $use->rowCount() === 1 ? 'ok' : 'invalid';   // 0 rows = someone else just used it
}

function otp_error(string $result): never
{
    match ($result) {
        'expired' => json_error(400, 'code_expired', 'That code has expired. Request a new one.'),
        'locked'  => json_error(400, 'code_locked', 'Too many wrong attempts. Request a new code.'),
        default   => json_error(400, 'invalid_code', "That code isn't correct. Check it and try again."),
    };
}
