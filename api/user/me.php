<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/middleware/auth.php';
require_once dirname(__DIR__) . '/helpers/user.php';

/** GET /user/me.php  ->  { id, name, firstName, email, bio, emailVerified, createdAt, avatar } */
require_method('GET');
$u = require_auth();
json_response(user_payload((int) $u['id']));
