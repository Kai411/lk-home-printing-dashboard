# Saves the GitHub read-only token used for automatic updates into .env
$ErrorActionPreference = 'Stop'
try {
  $root = Split-Path -Parent $PSScriptRoot
  $envFile = Join-Path $root ".env"
  $tok = (Read-Host "Paste the GitHub update token (starts with github_pat_), or press Enter to skip").Trim()
  if (-not $tok) { Write-Host "Skipped."; exit }
  $lines = @()
  if (Test-Path $envFile) { $lines = @(Get-Content $envFile | Where-Object { $_ -and $_ -notmatch 'LK_UPDATE_(TOKEN|REPO)=' }) }
  $lines += "LK_UPDATE_REPO=Kai411/lk-home-printing-dashboard"
  $lines += "LK_UPDATE_TOKEN=$tok"
  [IO.File]::WriteAllLines($envFile, [string[]]$lines)
  Write-Host "Saved. Restart the dashboard (windows\update.bat) and it will check for updates every hour."
} catch { Write-Host "Something went wrong: $_" -ForegroundColor Red }
