@echo off
setlocal EnableExtensions
title AdPilot Pro Studio - Build Portable + Setup EXE

cd /d "%~dp0"

echo ========================================================
echo   AdPilot Pro Studio (v1.0.7)
echo   Building Portable .exe AND Setup Installer .exe
echo ========================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js is not installed on this PC.
  echo Please install Node.js 22+ from https://nodejs.org and try again.
  pause
  exit /b 1
)

echo [1/2] Installing dependencies (npm install)...
call npm install
if errorlevel 1 goto :fail

echo.
echo [2/2] Building frontend, backend, Portable EXE, and Setup EXE...
call npm run build:desktop
if errorlevel 1 goto :fail

echo.
echo ========================================================
echo   SUCCESS! Both EXE files are ready in release\:
echo     - AdPilot Pro Studio 1.0.7.exe        (Portable)
echo     - AdPilot Pro Studio Setup 1.0.7.exe  (Setup Installer)
echo ========================================================
echo.

if exist "release" start "" explorer "release"
pause
exit /b 0

:fail
echo.
echo [ERROR] Build failed. Please read the error message above.
pause
exit /b 1
