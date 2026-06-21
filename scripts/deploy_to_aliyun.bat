@echo off
setlocal
title Upload to Aliyun
color 0b

cd /d "%~dp0.."
if errorlevel 1 goto :error

set "ALIYUN_USER=root"
set "ALIYUN_IP=115.29.210.85"
set "ALIYUN_PATH=/www/wwwroot/prompt-app"

echo ===================================================
echo Uploading latest files to Aliyun
echo ===================================================

echo [INFO] Upload server.js ...
scp "server.js" %ALIYUN_USER%@%ALIYUN_IP%:%ALIYUN_PATH%/
if errorlevel 1 goto :error

echo [INFO] Upload package.json and package-lock.json ...
scp "package.json" %ALIYUN_USER%@%ALIYUN_IP%:%ALIYUN_PATH%/
if errorlevel 1 goto :error
scp "package-lock.json" %ALIYUN_USER%@%ALIYUN_IP%:%ALIYUN_PATH%/
if errorlevel 1 goto :error

echo [INFO] Upload server directory ...
scp -r "server" %ALIYUN_USER%@%ALIYUN_IP%:%ALIYUN_PATH%/
if errorlevel 1 goto :error

echo [INFO] Upload frontend directory ...
scp -r "frontend" %ALIYUN_USER%@%ALIYUN_IP%:%ALIYUN_PATH%/
if errorlevel 1 goto :error

echo [INFO] Upload database.sqlite ...
scp "database.sqlite" %ALIYUN_USER%@%ALIYUN_IP%:%ALIYUN_PATH%/
if errorlevel 1 goto :error

echo.
echo [INFO] Restart pm2 on server ...
ssh %ALIYUN_USER%@%ALIYUN_IP% "cd %ALIYUN_PATH% && pm2 restart all"
if errorlevel 1 goto :error

echo.
echo ===================================================
echo [SUCCESS] Deploy finished.
echo ===================================================
pause
exit /b 0

:error
echo.
echo ===================================================
echo [ERROR] Deploy failed.
echo ===================================================
pause
exit /b 1
