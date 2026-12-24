$ErrorActionPreference = 'Stop'
$python = Join-Path $PSScriptRoot '.venv\Scripts\python.exe'
if (-not (Test-Path -LiteralPath $python)) {
    throw 'Create the local virtual environment and install requirements first. See README-JALIN.md.'
}
& $python (Join-Path $PSScriptRoot 'service.py')
exit $LASTEXITCODE
