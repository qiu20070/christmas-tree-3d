@echo off
chcp 65001 >nul
cd /d "%~dp0"
set "PORT=8770"

set "PY="
python -V >nul 2>&1 && set "PY=python"
if not defined PY ( python3 -V >nul 2>&1 && set "PY=python3" )
if not defined PY ( py -3 -V >nul 2>&1 && set "PY=py -3" )

if not defined PY (
  echo [ERROR] Python 3 not found. Install it from python.org and run this file again.
  pause
  exit /b 1
)

echo Serving on http://127.0.0.1:%PORT%/index.html
echo Keep this window open while you use the page. Close it to stop.
echo.

start "" /b powershell -NoProfile -Command "Start-Sleep -Milliseconds 1500; Start-Process 'http://127.0.0.1:%PORT%/index.html'"
%PY% -m http.server %PORT% --bind 127.0.0.1

echo.
echo Server stopped.
pause
