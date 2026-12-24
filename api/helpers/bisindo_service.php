<?php
declare(strict_types=1);

/** Start the local XAMPP recognition service when it is not already listening. */
function bisindo_service_listening(): bool
{
    $socket = @stream_socket_client('tcp://127.0.0.1:8765', $errno, $error, 0.25);
    if (!$socket) return false;
    fclose($socket);
    return true;
}

function ensure_bisindo_service(): bool
{
    if (bisindo_service_listening()) return true;
    if (PHP_OS_FAMILY !== 'Windows' || !function_exists('proc_open')) return false;
    $root = dirname(__DIR__, 2);
    $python = $root . '/bisindo-recognition/.venv/Scripts/python.exe';
    $service = $root . '/bisindo-recognition/service.py';
    if (!is_file($python) || !is_file($service)) return false;

    // Serialize startup across Apache workers. No request data enters the command.
    $lock = @fopen(sys_get_temp_dir() . '/jalin-bisindo-' . hash('sha256', $root) . '.lock', 'c');
    if (!$lock) return false;
    try {
        if (!flock($lock, LOCK_EX | LOCK_NB)) {
            @set_time_limit(40);
            for ($i = 0; $i < 100; $i++) {
                usleep(250000);
                if (bisindo_service_listening()) return true;
            }
            return false;
        }
        if (bisindo_service_listening()) return true;
        $quote = static fn(string $s): string => "'" . str_replace("'", "''", $s) . "'";
        $argument = '"' . str_replace('"', '`"', $service) . '"';
        $out = $root . '/storage/logs/bisindo-autostart.log';
        $err = $root . '/storage/logs/bisindo-autostart-error.log';
        $script = 'Start-Process -FilePath ' . $quote($python) .
            ' -ArgumentList ' . $quote($argument) . ' -WindowStyle Hidden' .
            ' -RedirectStandardOutput ' . $quote($out) . ' -RedirectStandardError ' . $quote($err);
        $powershell = (getenv('SystemRoot') ?: 'C:\\Windows') . '/System32/WindowsPowerShell/v1.0/powershell.exe';
        $encoded = base64_encode(mb_convert_encoding($script, 'UTF-16LE', 'UTF-8'));
        $process = @proc_open([$powershell, '-NoProfile', '-NonInteractive', '-EncodedCommand', $encoded],
            [0 => ['file', 'NUL', 'r'], 1 => ['file', 'NUL', 'a'], 2 => ['file', 'NUL', 'a']], $pipes);
        if (!is_resource($process) || proc_close($process) !== 0) return false;
        @set_time_limit(40);
        for ($i = 0; $i < 100; $i++) {
            if (bisindo_service_listening()) return true;
            usleep(250000);
        }
        return false;
    } finally {
        fclose($lock);
    }
}
