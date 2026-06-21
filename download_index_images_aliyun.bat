@echo off
setlocal
cd /d "%~dp0"
call "%~dp0scripts\download_index_images_aliyun.bat"
exit /b %errorlevel%
