@echo off
setlocal
pushd %~dp0
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0pack.ps1"
popd
endlocal
