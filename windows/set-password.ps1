# Asks for the dashboard password (hidden while typing) and saves it to .env
$root = Split-Path -Parent $PSScriptRoot
do {
  $a = Read-Host "Choose a password for the dashboard" -AsSecureString
  $b = Read-Host "Type it again" -AsSecureString
  $pa = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($a))
  $pb = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($b))
  if ($pa -ne $pb) { Write-Host "They don't match, try again." }
  elseif ($pa.Length -lt 6) { Write-Host "Use at least 6 characters." }
} until ($pa -eq $pb -and $pa.Length -ge 6)
Add-Content -Path (Join-Path $root ".env") -Value "LK_PASSWORD=$pa" -Encoding UTF8
Write-Host "Password saved."
