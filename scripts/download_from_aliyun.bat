@echo off
chcp 65001 >nul
title Download from Aliyun
color 0b

set "SCRIPT_DIR=%~dp0"
for %%I in ("%SCRIPT_DIR%..") do set "PROJECT_ROOT=%%~fI"
cd /d "%PROJECT_ROOT%"

echo ===================================================
echo   Downloading File from Alibaba Cloud
echo ===================================================

SET ALIYUN_USER=root
SET ALIYUN_IP=115.29.210.85
SET ALIYUN_PATH=/www/wwwroot/prompt-app

echo.
set TARGET_FILE=database.sqlite
set /p TARGET_FILE="Enter filename to download (e.g. database.sqlite) [default: database.sqlite]: "

if "%TARGET_FILE%"=="" (
    echo [ERROR] Filename cannot be empty.
    pause
    exit /b
)

echo.
echo Checking if local Node.js server is running...
tasklist /FI "IMAGENAME eq node.exe" 2>NUL | find /I /N "node.exe">NUL
if "%ERRORLEVEL%"=="0" (
    echo [WARN] Node.js server is running and might lock the file.
    echo Stopping Node.js server to allow file overwrite...
    taskkill /F /IM node.exe /T >nul 2>&1
    echo Server stopped.
)

echo.
echo Downloading and overwriting %TARGET_FILE% ...
scp %ALIYUN_USER%@%ALIYUN_IP%:%ALIYUN_PATH%/%TARGET_FILE% "%PROJECT_ROOT%\%TARGET_FILE%"

if %ERRORLEVEL% EQU 0 (
    echo.
    echo [INFO] Download Successful! %TARGET_FILE% has been overwritten.
    echo.
    echo ==================== NOTICE ====================
    echo The local file has been successfully replaced.
    echo You can now run start.bat to restart your server.
    echo ================================================
) else (
    echo.
    echo [ERROR] Download Failed. Check path, filename, and network.
)

pause