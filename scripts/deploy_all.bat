@echo off
setlocal
title Upload All to Aliyun
color 0b

cd /d "%~dp0.."
if errorlevel 1 goto :error

set "ALIYUN_USER=root"
set "ALIYUN_IP=115.29.210.85"
set "ALIYUN_PATH=/www/wwwroot/prompt-app"
set "TAR_FILE=deploy_package.tar.gz"

echo ===================================================
echo Uploading full project package to Aliyun
echo Excluding: img, img_thumb, node_modules, Download, *.bat
echo ===================================================

if exist "%TAR_FILE%" del /f /q "%TAR_FILE%"

echo [INFO] Step 1: create package...
tar.exe -czvf "%TAR_FILE%" --exclude=img --exclude=img_thumb --exclude=node_modules --exclude=Download --exclude=*.bat --exclude=deploy_package*.tar.gz --exclude=.git --exclude=.dbg --exclude=.claude --exclude=backups --exclude=260509api --exclude=260508NanoApi --exclude=temp_resp.json --exclude=news-structure-check.json --exclude=playwright-browsers.txt --exclude=Apimodel.txt .
if errorlevel 1 goto :error

echo.
echo [INFO] Step 2: upload package...
scp "%TAR_FILE%" %ALIYUN_USER%@%ALIYUN_IP%:%ALIYUN_PATH%/
if errorlevel 1 goto :error

echo.
echo [INFO] Step 3: extract package on server and restart pm2...
ssh %ALIYUN_USER%@%ALIYUN_IP% "cd %ALIYUN_PATH% && tar -xzvf %TAR_FILE% && rm -f %TAR_FILE% && pm2 restart all"
if errorlevel 1 goto :error

echo.
echo [INFO] Step 4: clean local package...
if exist "%TAR_FILE%" del /f /q "%TAR_FILE%"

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
