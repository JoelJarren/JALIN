<?php
declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/bootstrap.php';
require_once dirname(__DIR__, 2) . '/middleware/auth.php';

/**
 * POST /user/verify-email/resend.php
 * Only verified accounts can be signed in (login blocks the rest and re-sends the code from /auth/login.php),
 * so a signed-in user is always verified.
 */
require_method('POST');
require_auth();
json_response(['ok' => true, 'alreadyVerified' => true]);
