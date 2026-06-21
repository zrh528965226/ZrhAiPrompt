@echo off
setlocal EnableDelayedExpansion
cd /d "%~dp0"

set ALLURE_CMD=
if exist "%~dp0..\..\node_modules\allure-commandline\dist\bin\allure.bat" set "ALLURE_CMD=%~dp0..\..\node_modules\allure-commandline\dist\bin\allure.bat"
if "%ALLURE_CMD%"=="" if exist "%~dp0..\..\node_modules\.bin\allure.cmd" set "ALLURE_CMD=%~dp0..\..\node_modules\.bin\allure.cmd"
if "%ALLURE_CMD%"=="" (
  echo Allure CLI was not found.
  echo Run: npm.cmd install --save-dev allure-commandline
  exit /b 1
)

where java >nul 2>nul
if not "!ERRORLEVEL!"=="0" (
  for /d %%J in ("C:\Program Files\Eclipse Adoptium\jdk-*-hotspot") do (
    if exist "%%~fJ\bin\java.exe" (
      set "JAVA_HOME=%%~fJ"
      set "PATH=%%~fJ\bin;!PATH!"
    )
  )
)

if not exist "%~dp0allure-report\index.html" (
  echo allure-report was not found. Generating it from allure-results...
  call "!ALLURE_CMD!" generate "%~dp0allure-results" --clean -o "%~dp0allure-report"
)

echo Opening Allure report through a local web server...
echo Keep this window open while viewing the report.
call "!ALLURE_CMD!" open "%~dp0allure-report" -h 127.0.0.1 -p 0
