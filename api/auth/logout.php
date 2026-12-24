<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/helpers/otp.php';
require_once dirname(__DIR__) . '/helpers/auth.php';

/** POST /auth/logout.php   Ends the session. Safe to call when already logged out. */
require_method('POST');
session_logout();
json_response(['ok' => true]);
