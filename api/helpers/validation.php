<?php
declare(strict_types=1);

/** Remove control characters (keeps \n and \t), normalise newlines. Output escaping happens in the UI. */
function clean_text(string $s, bool $multiline = false): string
{
    $s = str_replace(["\r\n", "\r"], "\n", $s);
    $s = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $s) ?? '';
    if (!$multiline) {
        $s = preg_replace('/\s+/u', ' ', $s) ?? '';
    }
    return trim($s);
}

function str_len(string $s): int
{
    return mb_strlen($s, 'UTF-8');
}

function normalize_email(string $email): string
{
    return mb_strtolower(trim($email), 'UTF-8');
}

function is_valid_email(string $email): bool
{
    return strlen($email) <= 254 && filter_var($email, FILTER_VALIDATE_EMAIL) !== false;
}

/**
 * Password policy (server side, never trust the browser): 8+ characters, at most 72 bytes (bcrypt limit),
 * at least one letter and one digit.
 * Returns an error message or null when acceptable.
 */
function password_problem(string $pw): ?string
{
    $len = str_len($pw);
    if ($len < 8) return 'Use at least 8 characters.';
    if (strlen($pw) > 72) return 'Use at most 72 characters (shorter if you use emoji or accents).';
    if (!preg_match('/\p{L}/u', $pw) || !preg_match('/\d/', $pw)) return 'Include at least one letter and one number.';
    return null;
}

/** Fetch a string field from decoded JSON, or null if absent / not a string. */
function field_string(array $in, string $key): ?string
{
    return isset($in[$key]) && is_string($in[$key]) ? $in[$key] : null;
}

function is_in(mixed $v, array $allowed): bool
{
    return is_string($v) && in_array($v, $allowed, true);
}
