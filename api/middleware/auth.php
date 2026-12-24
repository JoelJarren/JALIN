<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/helpers/otp.php';   // app_secret()
require_once dirname(__DIR__) . '/helpers/auth.php';

/** Use at the top of any endpoint that needs a signed-in user. Answers 401 itself. */
function require_auth(): array
{
    $u = auth_user();
    if ($u === null) {
        json_error(401, 'unauthenticated', 'Please log in to continue.');
    }
    return $u;
}
