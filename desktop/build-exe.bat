@echo off
setlocal EnableExtensions
title AdPilot Windows EXE Builder (Portable + Setup)

echo ========================================================
echo   AdPilot — Building Portable .exe AND Setup .exe
echo ========================================================
echo.

cd /d "%~dp0.."

echo [1/5] Checking dependencies...
if not exist "node_modules" (
  call npm install
  if errorlevel 1 goto :fail
)

echo [2/5] Building frontend (all features + English default + simulators)...
call npm run build
if errorlevel 1 goto :fail

echo [3/5] Bundling full Express backend server (all APIs + 10-key pool)...
if not exist "desktop\dist-server" mkdir "desktop\dist-server"
call npx esbuild server.ts --bundle --platform=node --format=cjs --target=node20 --external:vite --outfile=desktop\dist-server\server.cjs
if errorlevel 1 goto :fail

echo [4/5] Copying built frontend into desktop\app-dist...
if exist "desktop\app-dist" rmdir /s /q "desktop\app-dist"
xcopy /E /I /Y "dist" "desktop\app-dist" >nul
if errorlevel 1 goto :fail

echo [5/5] Installing Electron builder & creating BOTH .exe files...
cd /d "%~dp0"
if not exist "node_modules" (
  call npm install
  if errorlevel 1 goto :fail
)
call npm run dist:all
if errorlevel 1 goto :fail

echo.
echo ========================================================
echo   SUCCESS! Both EXE files are ready inside:
echo   desktop\release\
echo     - AdPilot-Portable-1.0.0.exe  (no install needed)
echo     - AdPilot-Setup-1.0.0.exe     (full Windows setup)
echo ========================================================
echo.
pause
exit /b 0

:fail
echo.
echo [ERROR] Build failed. Read the message above and try again.
pause
exit /b 1
