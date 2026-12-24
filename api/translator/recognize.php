<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/helpers/rate_limit.php';
require_once dirname(__DIR__) . '/helpers/otp.php';
require_once dirname(__DIR__) . '/helpers/bisindo_service.php';

/** Public camera inference proxy. Frames stay in memory and are never saved. */
require_method('POST');
$input = json_body(410000);
$encoded = field_string($input, 'frame') ?? '';
$frame = base64_decode($encoded, true);
if ($frame === false || strlen($frame) > 300000) json_error(422, 'invalid_frame', 'Invalid camera frame.');
$info = @getimagesizefromstring($frame);
if (!$info || $info[2] !== IMAGETYPE_JPEG || $info[0] > 1280 || $info[1] > 720 || $info[0] < 1 || $info[1] < 1) {
    json_error(422, 'invalid_frame', 'Invalid camera frame.');
}
throttle('bisindo_frame', client_ip(), 180, 60);
$token = hash_hmac('sha256', 'jalin-bisindo-recognition', app_secret());
if (!ensure_bisindo_service()) json_error(503, 'recognition_unavailable', 'The recognition service is unavailable.');
$ch = curl_init('http://127.0.0.1:8765/recognize');
curl_setopt_array($ch, [
    CURLOPT_POST => true, CURLOPT_POSTFIELDS => $frame,
    CURLOPT_HTTPHEADER => ['Content-Type: image/jpeg', 'X-Jalin-Token: ' . $token],
    CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT_MS => 800, CURLOPT_TIMEOUT => 6,
    CURLOPT_FOLLOWLOCATION => false,
]);
$body = curl_exec($ch);
$status = curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
curl_close($ch);
if ($body === false || $status !== 200) json_error(503, 'recognition_unavailable', 'The recognition service is unavailable.');
$result = json_decode($body, true);
if (!is_array($result) || !array_key_exists('letter', $result)) json_error(503, 'recognition_unavailable', 'The recognition service is unavailable.');
json_response(['letter' => $result['letter'], 'confidence' => $result['confidence'] ?? 0]);
