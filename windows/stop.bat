@echo off
rem Stops the dashboard. It starts again next time you sign in (or run run-hidden.vbs).
powershell -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*server-loop.bat*' -or $_.CommandLine -like '*.output\server\index.mjs*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"
echo Stopped.
