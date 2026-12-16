@echo off
rem Runs the dashboard server and restarts it if it stops. Started hidden by run-hidden.vbs.
rem When the updater has downloaded a new build into .output-next, it is swapped in here before starting.
cd /d "%~dp0.."
if not exist data mkdir data
:loop
if exist ".output-next\server\index.mjs" (
  if exist .output-old rmdir /s /q .output-old
  move .output .output-old >nul
  move .output-next .output >nul
  echo [%date% %time%] Installed new build >> data\server.log
)
node --max-old-space-size=96 .output\server\index.mjs >> data\server.log 2>&1
timeout /t 5 /nobreak >nul
goto loop
