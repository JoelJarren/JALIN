<?php
declare(strict_types=1);

require_once __DIR__ . '/env.php';

return [
    // smtp = real delivery (default). log = development only: writes the message to storage/logs/mail.log.
    'driver'      => strtolower((string) env('MAIL_DRIVER', 'smtp')),
    'host'        => (string) env('SMTP_HOST', ''),
    'port'        => (int) env('SMTP_PORT', '587'),
    'security'    => strtolower((string) env('SMTP_SECURITY', 'tls')),   // tls (STARTTLS) | ssl | none
    'user'        => (string) env('SMTP_USER', ''),
    'pass'        => (string) env('SMTP_PASS', ''),
    'from'        => (string) env('MAIL_FROM_ADDRESS', ''),
    'from_name'   => (string) env('MAIL_FROM_NAME', 'JALIN'),
    // Keep true in production. Only set false for a local test server with a self-signed certificate.
    'verify_peer' => filter_var(env('SMTP_VERIFY_PEER', 'true'), FILTER_VALIDATE_BOOLEAN),
    'timeout'     => 12,
];
