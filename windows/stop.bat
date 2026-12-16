@echo off
rem Stops the dashboard. It starts again next time you sign in (or run run-hidden.vbs).
powershell -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*server-loop.bat*' -or $_.CommandLine -like '*.output\server\index.mjs*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"
powershell -NoProfile -Command "if (Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue) { Write-Host 'Still running (probably started as administrator). Run this file with right-click > Run as administrator.' } else { Write-Host 'Stopped.' }"
