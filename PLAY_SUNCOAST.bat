@echo off
cd /d "%~dp0"
title SUNCOAST Open-World Game Launcher
echo Starting SUNCOAST...
where python >nul 2>nul
if %errorlevel%==0 (
  echo Serving on http://localhost:8080/index.html
  start "" "http://localhost:8080/index.html"
  python -m http.server 8080
) else (
  echo Python not found; opening index.html directly in your default browser...
  start "" "%~dp0index.html"
)
