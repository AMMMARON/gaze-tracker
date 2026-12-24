@echo off
rem Double-click to run on Windows. Uses Node.js, or Python when Node.js is not installed.
cd /d "%~dp0"
where node >nul 2>nul
if %errorlevel%==0 (
  node server.mjs
  goto end
)
where py >nul 2>nul
if %errorlevel%==0 (
  start "" http://localhost:8080/
  py -m http.server 8080 --bind 127.0.0.1
  goto end
)
echo Install Node.js from https://nodejs.org and run this file again.
:end
pause
