@echo off
rem LK Home Printing dashboard: one-time setup on Windows.
rem Installs, builds, sets the sign-in password, opens the firewall for your own devices only,
rem and makes the dashboard start by itself (hidden) whenever you sign in to Windows.
setlocal
cd /d "%~dp0.."

net session >nul 2>&1
if errorlevel 1 (
  echo Asking for administrator permission to add a firewall rule...
  powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
  exit /b
)

where node >nul 2>&1
if errorlevel 1 (
  echo Node.js is not installed. Install the LTS version from https://nodejs.org then run this again.
  pause & exit /b 1
)

echo.
echo [1/5] Installing and building (a few minutes the first time)...
call npm install --no-audit --no-fund || (pause & exit /b 1)
call npx nuxt build || (pause & exit /b 1)

echo.
echo [2/5] Sign-in password
if exist .env (
  findstr /b "LK_PASSWORD=" .env >nul && echo A password is already set in .env. Delete that line and run setup again to change it.
)
findstr /b "LK_PASSWORD=" .env >nul 2>&1
if errorlevel 1 powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0set-password.ps1"

echo.
echo [2b] Automatic updates (optional)
findstr /b "LK_UPDATE_TOKEN=" .env >nul 2>&1
if errorlevel 1 powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0set-update-token.ps1"

echo.
echo [3/5] Firewall: allow port 4180 from this Wi-Fi and from your Tailscale devices only
netsh advfirewall firewall delete rule name="LK Home Printing dashboard" >nul 2>&1
netsh advfirewall firewall add rule name="LK Home Printing dashboard" dir=in action=allow protocol=TCP localport=4180 remoteip=LocalSubnet,100.64.0.0/10 profile=any >nul

echo.
echo [4/5] Start automatically when you sign in to Windows (no window)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0autostart.ps1" -Install

echo.
echo [5/5] Starting it now...
rem Start it as you (not as administrator), so stop.bat and the updater can manage it later
explorer.exe "%~dp0run-hidden.vbs"
timeout /t 4 >nul
start "" http://localhost:4180

echo.
echo Done. The dashboard is at http://localhost:4180 on this laptop.
echo From your phone: install Tailscale, sign in with the same account, then open http://%COMPUTERNAME%:4180
echo (see README.md, "Open it from your phone").
pause
