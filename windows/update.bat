@echo off
rem After replacing the app files with a newer version: rebuild and restart. Your data folder is kept.
cd /d "%~dp0.."
call "%~dp0stop.bat"
call npm install --no-audit --no-fund && call npx nuxt build && wscript "%~dp0run-hidden.vbs"
echo Updated and restarted.
pause
