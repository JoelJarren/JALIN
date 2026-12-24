<?php
declare(strict_types=1);
require_once __DIR__ . '/bootstrap.php';

/** POST /api/translator.php { q, source: en|id|auto, target: en|id } */
require_method('POST');
require_auth();
$in = json_body();
$q = $in['q'] ?? null;
$source = $in['source'] ?? 'auto';
$target = $in['target'] ?? null;
if (!is_string($q) || trim($q) === '' || mb_strlen($q) > 5000) {
    json_error(422, 'invalid_input', 'Enter text containing 1 to 5,000 characters.');
}
if (!in_array($source, ['en', 'id', 'auto'], true)) json_error(422, 'invalid_source', 'Choose English, Indonesian, or automatic detection.');
if (!in_array($target, ['en', 'id'], true)) json_error(422, 'invalid_target', 'Choose English or Indonesian as the target language.');
if ($source !== 'auto' && $source === $target) json_error(422, 'same_language', 'Source and target must be different.');
$apiKey = (string) config('app.translation_api_key', '');
$apiUrl = (string) config('app.translation_api_url', '');
if ($apiKey === '' || $apiUrl === '' || !filter_var($apiUrl, FILTER_VALIDATE_URL) || !function_exists('curl_init')) {
    json_error(503, 'translator_unconfigured', 'Translation service is not configured. Set TRANSLATION_API_URL and TRANSLATION_API_KEY in api/.env.');
}
$requestData = ['q' => trim($q), 'source' => $source, 'target' => $target, 'format' => 'text'];
if ($apiKey !== '') $requestData['api_key'] = $apiKey;
$payload = json_encode($requestData, JSON_UNESCAPED_UNICODE);
$ch = curl_init(rtrim($apiUrl, '/') . '/translate');
curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_POSTFIELDS => $payload,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_CONNECTTIMEOUT => 5,
    CURLOPT_TIMEOUT => 20,
    CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'Accept: application/json'],
]);
$response = curl_exec($ch);
$status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
$failed = $response === false;
curl_close($ch);
$data = is_string($response) ? json_decode($response, true) : null;
if ($failed || $status < 200 || $status >= 300 || !is_array($data) || !isset($data['translatedText']) || !is_string($data['translatedText'])) {
    json_error(502, 'translation_failed', 'The translation service could not complete this request. Please try again later.');
}
json_response([
    'translatedText' => $data['translatedText'], 'sourceLanguage' => $source, 'targetLanguage' => $target,
    'detectedLanguage' => $source === 'auto' ? ($data['detectedLanguage']['language'] ?? null) : $source,
]);
