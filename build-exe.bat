@echo off
setlocal EnableExtensions
title AdPilot Pro Studio - Build Portable + Setup EXE

cd /d "%~dp0"

set "PORTABLE_EXE=release\AdPilot Pro Studio 1.0.7.exe"
set "SETUP_EXE=release\AdPilot Pro Studio Setup 1.0.7.exe"
set "LOG_FILE=build-log.txt"
set "CSC_IDENTITY_AUTO_DISCOVERY=false"
set "WIN_CSC_LINK="

echo AdPilot Pro Studio v1.0.7 build started at %DATE% %TIME% > "%LOG_FILE%"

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

for /f "delims=" %%v in ('node -v') do echo Node.js version: %%v
echo.

echo [1/4] Installing dependencies (npm install)...
call npm install --no-audit --no-fund >> "%LOG_FILE%" 2>&1
if errorlevel 1 (
  echo Standard npm install hit a conflict. Retrying with --legacy-peer-deps...
  call npm install --legacy-peer-deps --no-audit --no-fund >> "%LOG_FILE%" 2>&1
  if errorlevel 1 goto :fail
)

echo [2/4] Building frontend (vite build)...
call npm run build >> "%LOG_FILE%" 2>&1
if errorlevel 1 goto :fail

echo [3/4] Building backend server bundle (esbuild)...
call npm run build:server >> "%LOG_FILE%" 2>&1
if errorlevel 1 goto :fail

echo [4/4] Packaging Portable EXE and Setup Installer EXE...
call npx electron-builder --win nsis portable --x64 --publish never -c.win.signAndEditExecutable=false >> "%LOG_FILE%" 2>&1
if errorlevel 1 goto :fail

if not exist "%PORTABLE_EXE%" goto :missing_exe
if not exist "%SETUP_EXE%" goto :missing_exe

echo.
echo ========================================================
echo   SUCCESS! Both EXE files are ready in release\:
echo     - %PORTABLE_EXE%
echo     - %SETUP_EXE%
echo ========================================================
echo.
dir "release\*.exe"
echo.

start "" explorer "release"
pause
exit /b 0

:missing_exe
echo.
echo [ERROR] Build finished, but expected .exe files were not found in release\.
echo Check what was generated below and open %LOG_FILE% for full details:
if exist "release" dir /b "release"
echo.
pause
exit /b 1

:fail
echo.
echo [ERROR] Build failed. Last lines from %LOG_FILE%:
echo --------------------------------------------------------
powershell -NoProfile -Command "if (Test-Path '%LOG_FILE%') { Get-Content '%LOG_FILE%' -Tail 35 }"
echo --------------------------------------------------------
echo Full error log saved in: %CD%\%LOG_FILE%
echo.
pause
exit /b 1
