@echo off
setlocal ENABLEDELAYEDEXPANSION
set PORT=5173
set HOST=127.0.0.1
set MODE=local

if /I "%1"=="lan" (
  set HOST=0.0.0.0
  set MODE=lan
)

pushd %~dp0

REM Try to determine local IPv4 for convenience when in LAN mode
set LOCAL_IP=
if /I "%MODE%"=="lan" (
  for /f "usebackq delims=" %%i in (`powershell -NoProfile -Command "(Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -notlike '127.*' -and $_.InterfaceOperationalStatus -eq 'Up' } | Select-Object -First 1 -ExpandProperty IPAddress)"`) do set LOCAL_IP=%%i
)

where python >nul 2>nul
if %errorlevel%==0 (
  echo Serving with Python on http://%HOST%:%PORT%/
  if /I "%MODE%"=="lan" if not "%LOCAL_IP%"=="" echo Open on your phone: http://%LOCAL_IP%:%PORT%/
  python -m http.server %PORT% --bind %HOST%
  popd
  exit /b 0
)

where py >nul 2>nul
if %errorlevel%==0 (
  echo Serving with Python (py) on http://%HOST%:%PORT%/
  if /I "%MODE%"=="lan" if not "%LOCAL_IP%"=="" echo Open on your phone: http://%LOCAL_IP%:%PORT%/
  py -m http.server %PORT% --bind %HOST%
  popd
  exit /b 0
)

where npx >nul 2>nul
if %errorlevel%==0 (
  echo Serving with http-server on http://%HOST%:%PORT%/
  if /I "%MODE%"=="lan" if not "%LOCAL_IP%"=="" echo Open on your phone: http://%LOCAL_IP%:%PORT%/
  npx http-server -a %HOST% -p %PORT% -c-1
  popd
  exit /b 0
)

echo Could not find Python or Node's http-server.
echo Install Python (https://python.org) or Node.js (https://nodejs.org),
echo or use the VS Code Live Server extension to run index.html.
popd
endlocal
