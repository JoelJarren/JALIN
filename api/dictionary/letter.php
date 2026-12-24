<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';

/** GET /api/dictionary/letter.php?letter=A */
require_method('GET');
$letter = isset($_GET['letter']) ? trim(mb_strtoupper((string) $_GET['letter'])) : '';
if (!preg_match('/^[A-Z]$/', $letter)) json_error(400, 'invalid_letter', 'Letter must be A through Z.');

// No verified BISINDO alphabet images or gesture descriptions are currently installed.
// Return the selectable letter and an honest missing-asset state, never an invented gesture.
json_response([
    'letter' => $letter,
    'letterName' => 'Letter ' . $letter,
    'language' => 'BISINDO',
    'referenceStatus' => 'asset_unavailable',
    'signDescription' => 'No verified BISINDO demonstration asset or description is available for this letter.',
    'image' => null,
]);
