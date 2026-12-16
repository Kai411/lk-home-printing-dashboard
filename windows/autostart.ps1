# Adds or removes the dashboard from Windows start-up (runs hidden when you sign in).
param([switch]$Install, [switch]$Remove)
$startup = [Environment]::GetFolderPath('Startup')
$lnk = Join-Path $startup 'LK Home Printing dashboard.lnk'
if ($Remove) { Remove-Item $lnk -ErrorAction SilentlyContinue; Write-Host "Removed from start-up."; exit }
$ws = New-Object -ComObject WScript.Shell
$s = $ws.CreateShortcut($lnk)
$s.TargetPath = "$env:WINDIR\System32\wscript.exe"
$s.Arguments = '"' + (Join-Path $PSScriptRoot 'run-hidden.vbs') + '"'
$s.WorkingDirectory = Split-Path -Parent $PSScriptRoot
$s.Save()
Write-Host "Will start by itself when you sign in to Windows."
