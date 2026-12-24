<?php
declare(strict_types=1);

/** Send one email. Throws RuntimeException on any failure (callers decide what the user sees). */
function mail_send(string $to, string $subject, string $text, string $html): void
{
    $c = config('mail');
    if (str_contains($to, "\r") || str_contains($to, "\n") || !filter_var($to, FILTER_VALIDATE_EMAIL)) {
        throw new RuntimeException('Invalid recipient address');
    }
    if ($c['driver'] === 'log') {
        $dir = dirname(config('app.log_file'));
        @file_put_contents($dir . '/mail.log', "=== " . gmdate('c') . " TO: $to\nSubject: $subject\n\n$text\n\n", FILE_APPEND | LOCK_EX);
        return;
    }
    if ($c['host'] === '' || $c['from'] === '' || !filter_var($c['from'], FILTER_VALIDATE_EMAIL)) {
        throw new RuntimeException('SMTP is not configured (SMTP_HOST / MAIL_FROM_ADDRESS missing in api/.env)');
    }
    smtp_deliver($c, $to, mail_build($c, $to, $subject, $text, $html));
}

function mail_header_text(string $s): string
{
    $s = str_replace(["\r", "\n"], ' ', $s);
    return preg_match('/^[\x20-\x7E]*$/', $s) ? $s : '=?UTF-8?B?' . base64_encode($s) . '?=';
}

function mail_build(array $c, string $to, string $subject, string $text, string $html): string
{
    $domain = substr(strrchr($c['from'], '@'), 1);
    $b = 'jalin_' . bin2hex(random_bytes(8));
    $enc = fn(string $s): string => chunk_split(base64_encode($s), 76, "\r\n");
    $from = mail_header_text($c['from_name']) . ' <' . $c['from'] . '>';
    $h = [
        'Date: ' . gmdate('D, d M Y H:i:s') . ' +0000',
        'From: ' . $from,
        'To: <' . $to . '>',
        'Subject: ' . mail_header_text($subject),
        'Message-ID: <' . bin2hex(random_bytes(12)) . '@' . $domain . '>',
        'MIME-Version: 1.0',
        'Content-Type: multipart/alternative; boundary="' . $b . '"',
    ];
    return implode("\r\n", $h) . "\r\n\r\n"
        . "--$b\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . $enc($text)
        . "--$b\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . $enc($html)
        . "--$b--\r\n";
}

function smtp_read($fp): array
{
    $text = '';
    do {
        $line = fgets($fp, 1024);
        if ($line === false) throw new RuntimeException('SMTP connection closed or timed out');
        $text .= $line;
    } while (isset($line[3]) && $line[3] === '-');
    return [(int) substr($text, 0, 3), trim($text)];
}

function smtp_cmd($fp, ?string $line, array $expect): string
{
    if ($line !== null) fwrite($fp, $line . "\r\n");
    [$code, $text] = smtp_read($fp);
    if (!in_array($code, $expect, true)) {
        // Never include the command (it may hold credentials) in the error.
        throw new RuntimeException('SMTP error ' . $code . ': ' . substr($text, 0, 160));
    }
    return $text;
}

function smtp_deliver(array $c, string $to, string $message): void
{
    $verify = (bool) $c['verify_peer'];
    $ctx = stream_context_create(['ssl' => [
        'verify_peer' => $verify, 'verify_peer_name' => $verify, 'allow_self_signed' => !$verify,
        'peer_name' => $c['host'], 'SNI_enabled' => true,
    ]]);
    $scheme = $c['security'] === 'ssl' ? 'ssl' : 'tcp';
    $fp = @stream_socket_client("$scheme://{$c['host']}:{$c['port']}", $errno, $errstr, (float) $c['timeout'], STREAM_CLIENT_CONNECT, $ctx);
    if (!$fp) throw new RuntimeException("Cannot connect to SMTP server {$c['host']}:{$c['port']} ($errstr)");
    stream_set_timeout($fp, (int) $c['timeout']);
    try {
        smtp_cmd($fp, null, [220]);
        $ehlo = 'EHLO ' . (parse_url((string) config('app.url'), PHP_URL_HOST) ?: 'localhost');
        smtp_cmd($fp, $ehlo, [250]);
        if ($c['security'] === 'tls') {
            smtp_cmd($fp, 'STARTTLS', [220]);
            if (!@stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) {
                throw new RuntimeException('STARTTLS failed (check certificate / SMTP_VERIFY_PEER)');
            }
            smtp_cmd($fp, $ehlo, [250]);
        }
        if ($c['user'] !== '') {
            smtp_cmd($fp, 'AUTH LOGIN', [334]);
            smtp_cmd($fp, base64_encode($c['user']), [334]);
            smtp_cmd($fp, base64_encode($c['pass']), [235]);
        }
        smtp_cmd($fp, 'MAIL FROM:<' . $c['from'] . '>', [250]);
        smtp_cmd($fp, 'RCPT TO:<' . $to . '>', [250, 251]);
        smtp_cmd($fp, 'DATA', [354]);
        fwrite($fp, str_replace("\r\n.", "\r\n..", $message) . "\r\n.\r\n");
        smtp_cmd($fp, null, [250]);
        @fwrite($fp, "QUIT\r\n");
    } finally {
        fclose($fp);
    }
}

/* ---------- Templates ---------- */

function otp_mail(string $kind, string $code, int $minutes): array
{
    $verify = $kind === 'verify';
    $subject = $verify ? 'Your JALIN verification code' : 'Your JALIN password reset code';
    $lead = $verify ? 'Use this code to verify your email address and finish creating your JALIN account.'
                    : 'Use this code to choose a new password for your JALIN account.';
    $text = "$lead\n\nYour code: $code\n\nIt expires in $minutes minutes and works once.\n"
          . "If you did not ask for this, you can ignore this email. Nobody can use the code without access to your inbox.\n\nJALIN — Connecting Beyond Language\n";
    $h = fn(string $s): string => htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $html = '<!DOCTYPE html><html><body style="margin:0;background:#F5F1E8;font-family:Arial,Helvetica,sans-serif;color:#292E32">'
          . '<div style="max-width:480px;margin:0 auto;padding:32px 24px">'
          . '<p style="font-size:13px;letter-spacing:.12em;color:#315B68;margin:0 0 16px"><strong>JALIN</strong></p>'
          . '<div style="background:#ffffff;border-radius:16px;padding:28px">'
          . '<p style="margin:0 0 20px;font-size:16px;line-height:1.5">' . $h($lead) . '</p>'
          . '<p style="margin:0 0 20px;font-size:32px;letter-spacing:.3em;font-weight:bold;color:#315B68;background:#DCE8E2;border-radius:12px;text-align:center;padding:16px 0">' . $h($code) . '</p>'
          . '<p style="margin:0;font-size:14px;line-height:1.5;color:#4a5358">This code expires in ' . $minutes . ' minutes and works once. '
          . 'If you did not ask for it, you can safely ignore this email.</p></div>'
          . '<p style="font-size:12px;color:#6b7478;margin:16px 0 0">Connecting Beyond Language</p></div></body></html>';
    return [$subject, $text, $html];
}

function send_otp_email(string $to, string $kind, string $code): void
{
    [$subject, $text, $html] = otp_mail($kind, $code, OTP_TTL_MINUTES);
    mail_send($to, $subject, $text, $html);
}

