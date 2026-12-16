@echo off
rem Double-click to save the GitHub token for automatic updates.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0set-update-token.ps1"
pause
