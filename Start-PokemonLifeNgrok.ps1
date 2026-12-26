$ErrorActionPreference = 'Stop'

$ngrok = Get-Command ngrok -ErrorAction SilentlyContinue
if (-not $ngrok) {
    throw 'ngrok executable was not found on PATH. Install ngrok and configure its authtoken, then run this script again.'
}

& $ngrok.Source http 5173 --domain=gravel-deviation-cuddle.ngrok-free.dev
exit $LASTEXITCODE
