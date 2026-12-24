<?php
declare(strict_types=1);

const AVATAR_BGS     = ['sage', 'blue', 'teal', 'ivory', 'sand'];
const AVATAR_PRESETS = ['short', 'long', 'curls', 'scarf', 'hand', 'chat', 'thread', 'globe', 'book', 'sound'];
const AVATAR_MAX_STORED_BYTES = 300 * 1024;

/**
 * Validate an avatar object from the browser: { type: initials|preset|photo, bg, preset?, photo? }.
 * Photos are NEVER stored as sent: the bytes are decoded, checked by signature and size, drawn onto a fresh GD image
 * (which drops EXIF/GPS and any hidden payload) and re-encoded. Returns the clean avatar plus the bytes to store.
 */
function clean_avatar(mixed $raw): array
{
    if (!is_array($raw)) json_error(422, 'validation_failed', 'The avatar is not valid.', ['avatar' => 'Invalid avatar.']);
    $bg = $raw['bg'] ?? 'blue';
    $type = $raw['type'] ?? 'initials';
    if (!is_in($bg, AVATAR_BGS) || !is_in($type, ['initials', 'preset', 'photo'])) {
        json_error(422, 'validation_failed', 'The avatar is not valid.', ['avatar' => 'Invalid avatar.']);
    }
    $out = ['type' => $type, 'bg' => $bg, 'preset' => null, 'bytes' => null, 'mime' => null];
    if ($type === 'preset') {
        if (!is_in($raw['preset'] ?? null, AVATAR_PRESETS)) json_error(422, 'validation_failed', 'Choose one of the available avatar designs.', ['avatar' => 'Unknown design.']);
        $out['preset'] = $raw['preset'];
    }
    if ($type === 'photo') {
        $photo = $raw['photo'] ?? '';
        if (!is_string($photo) || strlen($photo) > 600000 || !preg_match('#^data:image/(?:webp|jpeg);base64,([A-Za-z0-9+/]+={0,2})$#', $photo, $m)) {
            json_error(422, 'validation_failed', 'Upload a JPG, PNG or WebP photo under 5 MB.', ['avatar' => 'Invalid photo.']);
        }
        $bin = base64_decode($m[1], true);
        if ($bin === false || strlen($bin) < 100 || strlen($bin) > 450000) json_error(422, 'validation_failed', 'That photo is too large or damaged.', ['avatar' => 'Invalid photo.']);
        $mime = (new finfo(FILEINFO_MIME_TYPE))->buffer($bin);
        $info = @getimagesizefromstring($bin);
        if (!in_array($mime, ['image/webp', 'image/jpeg'], true) || !$info || $info[0] < 64 || $info[1] < 64 || $info[0] > 1024 || $info[1] > 1024) {
            json_error(422, 'validation_failed', 'That photo could not be accepted. Use a JPG, PNG or WebP image.', ['avatar' => 'Invalid photo.']);
        }
        $src = @imagecreatefromstring($bin);
        if (!$src) json_error(422, 'validation_failed', 'That photo could not be read.', ['avatar' => 'Invalid photo.']);
        $w = imagesx($src); $h = imagesy($src);
        $side = min($w, $h, 320);                      // square, at most 320 x 320
        $dst = imagecreatetruecolor($side, $side);
        imagecopyresampled($dst, $src, 0, 0, (int) (($w - min($w, $h)) / 2), (int) (($h - min($w, $h)) / 2), $side, $side, min($w, $h), min($w, $h));
        ob_start();
        if (function_exists('imagewebp')) { imagewebp($dst, null, 82); $out['mime'] = 'image/webp'; }
        else { imagejpeg($dst, null, 85); $out['mime'] = 'image/jpeg'; }
        $out['bytes'] = (string) ob_get_clean();
        if ($out['bytes'] === '' || strlen($out['bytes']) > AVATAR_MAX_STORED_BYTES) json_error(422, 'validation_failed', 'That photo is too large after processing. Try a smaller one.', ['avatar' => 'Too large.']);
    }
    return $out;
}
