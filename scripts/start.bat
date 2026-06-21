@echo off
title Prompt App Launcher
color 0a

set "SCRIPT_DIR=%~dp0"
for %%I in ("%SCRIPT_DIR%..") do set "PROJECT_ROOT=%%~fI"
cd /d "%PROJECT_ROOT%"

echo ===================================================
echo   Starting Prompt App (Node.js Server)
echo ===================================================

if not exist "node_modules\" (
    echo [INFO] node_modules not found. Installing dependencies...
    call npm install
)

echo.
echo [INFO] Starting the server...
echo [INFO] The browser will open automatically at http://localhost:3000/

start http://localhost:3000/
node server.js

pause