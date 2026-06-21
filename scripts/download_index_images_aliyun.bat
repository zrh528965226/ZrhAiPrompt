@echo off
setlocal EnableExtensions
title Download Index Images From Aliyun
color 0b

cd /d "%~dp0.."
if errorlevel 1 goto :error

set "ALIYUN_USER=root"
set "ALIYUN_IP=115.29.210.85"
set "ALIYUN_PATH=/www/wwwroot/prompt-app"
set "REMOTE_INDEX_DIR=%ALIYUN_PATH%/img/index/2026"
set "LOCAL_BASE=%CD%\img\index\2026"
set "LOCAL_TMP_DIR=%CD%\Download\aliyun_index_tmp"
set "MONTH_A=5"
set "MONTH_B=6"

echo ===================================================
echo Download homepage images from Aliyun
echo Year  : 2026
echo Month : 5 and 6
echo Remote: %REMOTE_INDEX_DIR%
echo Local : %LOCAL_BASE%
echo Tmp   : %LOCAL_TMP_DIR%
echo ===================================================
echo.

where ssh >nul 2>nul
if errorlevel 1 goto :missing_ssh

where scp >nul 2>nul
if errorlevel 1 goto :missing_scp

where tar >nul 2>nul
if errorlevel 1 goto :missing_tar

if not exist "%LOCAL_BASE%" mkdir "%LOCAL_BASE%"
if not exist "%LOCAL_TMP_DIR%" mkdir "%LOCAL_TMP_DIR%"

call :download_month %MONTH_A%
if errorlevel 1 goto :error

echo.
call :download_month %MONTH_B%
if errorlevel 1 goto :error

echo.
echo ===================================================
echo [SUCCESS] Download finished.
echo Local folder: %LOCAL_BASE%
echo ===================================================
pause
exit /b 0

:download_month
set "MONTH_NUM=%~1"
set "REMOTE_MONTH_PATTERN=%MONTH_NUM%*"
set "REMOTE_ARCHIVE=/tmp/prompt_index_2026_%MONTH_NUM%.tar.gz"
set "LOCAL_ARCHIVE=%LOCAL_TMP_DIR%\prompt_index_2026_%MONTH_NUM%.tar.gz"

if exist "%LOCAL_ARCHIVE%" del /f /q "%LOCAL_ARCHIVE%"

echo [INFO] Processing month %MONTH_NUM%...
echo [INFO] 1/4 create remote archive for month %MONTH_NUM%...
ssh %ALIYUN_USER%@%ALIYUN_IP% "cd %REMOTE_INDEX_DIR% && echo [REMOTE] checking month %MONTH_NUM%... && ls -d %REMOTE_MONTH_PATTERN% >/dev/null 2>&1 && echo [REMOTE] file count: && find %REMOTE_MONTH_PATTERN% -type f | wc -l && echo [REMOTE] creating archive... && tar -czf %REMOTE_ARCHIVE% %REMOTE_MONTH_PATTERN% && ls -lh %REMOTE_ARCHIVE%"
if errorlevel 1 exit /b 1

echo [INFO] 2/4 download month %MONTH_NUM% archive...
scp %ALIYUN_USER%@%ALIYUN_IP%:%REMOTE_ARCHIVE% "%LOCAL_ARCHIVE%"
if errorlevel 1 exit /b 1

echo [INFO] 3/4 extract month %MONTH_NUM% archive...
tar -xzf "%LOCAL_ARCHIVE%" -C "%LOCAL_BASE%"
if errorlevel 1 exit /b 1

echo [INFO] 4/4 clean month %MONTH_NUM% temp archive...
ssh %ALIYUN_USER%@%ALIYUN_IP% "rm -f %REMOTE_ARCHIVE%"
if exist "%LOCAL_ARCHIVE%" del /f /q "%LOCAL_ARCHIVE%"

exit /b 0

:missing_ssh
echo [ERROR] ssh was not found in PATH.
echo Please install OpenSSH client first.
pause
exit /b 1

:missing_scp
echo [ERROR] scp was not found in PATH.
echo Please install OpenSSH client first.
pause
exit /b 1

:missing_tar
echo [ERROR] tar was not found in PATH.
echo Please make sure tar.exe is available on Windows.
pause
exit /b 1

:error
echo.
echo ===================================================
echo [ERROR] Download failed.
echo ===================================================
echo Please check:
echo 1. ssh/scp login works
echo 2. remote path exists: %REMOTE_INDEX_DIR%
echo 3. remote month folders start with 5 and 6
echo 4. local tar can extract .tar.gz files
if exist "%LOCAL_TMP_DIR%\prompt_index_2026_%MONTH_A%.tar.gz" del /f /q "%LOCAL_TMP_DIR%\prompt_index_2026_%MONTH_A%.tar.gz"
if exist "%LOCAL_TMP_DIR%\prompt_index_2026_%MONTH_B%.tar.gz" del /f /q "%LOCAL_TMP_DIR%\prompt_index_2026_%MONTH_B%.tar.gz"
pause
exit /b 1
