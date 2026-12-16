# Saves the GitHub read-only token used for automatic updates into .env
$root = Split-Path -Parent $PSScriptRoot
$envFile = Join-Path $root ".env"
Write-Host "Paste the GitHub update token (starts with github_pat_), or press Enter to skip automatic updates:"
$t = Read-Host -AsSecureString
$tok = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($t))
if (-not $tok) { Write-Host "Skipped."; exit }
$lines = @(); if (Test-Path $envFile) { $lines = Get-Content $envFile | Where-Object { $_ -notmatch '^LK_UPDATE_(TOKEN|REPO)=' } }
$lines += "LK_UPDATE_REPO=Kai411/lk-home-printing-dashboard"
$lines += "LK_UPDATE_TOKEN=$tok"
Set-Content -Path $envFile -Value $lines -Encoding UTF8
Write-Host "Saved. The dashboard will check for updates every hour."
