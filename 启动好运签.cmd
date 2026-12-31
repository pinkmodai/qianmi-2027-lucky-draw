@echo off
cd /d "%~dp0"
powershell -NoProfile -WindowStyle Hidden -Command "$env:HOST='0.0.0.0'; Start-Process -FilePath 'node' -ArgumentList 'server.js' -WorkingDirectory (Get-Location) -WindowStyle Hidden"
timeout /t 2 /nobreak >nul
start "" "http://localhost:4173/"
