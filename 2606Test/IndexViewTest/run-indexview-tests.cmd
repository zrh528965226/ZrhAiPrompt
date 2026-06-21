@echo off
setlocal EnableDelayedExpansion
cd /d "%~dp0"

echo.
echo ========================================
echo IndexView.html test runner
echo ========================================
echo.
if "%INDEX_TEST_BASE_URL%"=="" (
  echo Target: http://127.0.0.1:3000
) else (
  echo Target: %INDEX_TEST_BASE_URL%
)
if "%INDEX_TEST_USER%"=="" (
  echo Normal user: zrh006
) else (
  echo Normal user: %INDEX_TEST_USER%
)
if "%INDEX_TEST_ADMIN_USER%"=="" (
  echo Admin user: zrh
) else (
  echo Admin user: %INDEX_TEST_ADMIN_USER%
)
echo.

node indexview-test-runner.js
set TEST_EXIT=%ERRORLEVEL%

echo.
echo Latest HTML report:
echo %~dp0results\indexview-test-result-latest.html
echo.
echo Allure results:
echo %~dp0allure-results
echo.

set ALLURE_CMD=
if exist "%~dp0..\..\node_modules\allure-commandline\dist\bin\allure.bat" set "ALLURE_CMD=%~dp0..\..\node_modules\allure-commandline\dist\bin\allure.bat"
if "%ALLURE_CMD%"=="" if exist "%~dp0..\..\node_modules\.bin\allure.cmd" set "ALLURE_CMD=%~dp0..\..\node_modules\.bin\allure.cmd"
if "%ALLURE_CMD%"=="" (
  where allure >nul 2>nul && set "ALLURE_CMD=allure"
)

if not "!ALLURE_CMD!"=="" (
  where java >nul 2>nul
  if not "!ERRORLEVEL!"=="0" (
    for /d %%J in ("C:\Program Files\Eclipse Adoptium\jdk-*-hotspot") do (
      if exist "%%~fJ\bin\java.exe" (
        set "JAVA_HOME=%%~fJ"
        set "PATH=%%~fJ\bin;!PATH!"
      )
    )
    where java >nul 2>nul
  )
  if not "!ERRORLEVEL!"=="0" (
    echo Allure CLI was found, but Java was not found in PATH.
    echo Raw Allure results were generated. Install Java 8+ or set JAVA_HOME, then rerun this script.
  ) else (
    echo Generating Allure HTML report...
    call "!ALLURE_CMD!" generate "%~dp0allure-results" --clean -o "%~dp0allure-report"
    if exist "%~dp0allure-report\index.html" (
      echo Allure HTML report:
      echo %~dp0allure-report\index.html
    ) else (
      echo Allure HTML generation failed. Raw results are still available in allure-results.
    )
    echo Generating Allure single-file report...
    call "!ALLURE_CMD!" generate "%~dp0allure-results" --clean --single-file -o "%~dp0allure-report-single"
    if exist "%~dp0allure-report-single\index.html" (
      echo Allure single-file report:
      echo %~dp0allure-report-single\index.html
    ) else (
      echo Allure single-file generation failed.
    )
  )
) else (
  echo Allure CLI was not found. Raw Allure results were generated.
  echo Install option: npm.cmd install --save-dev allure-commandline
  echo Then rerun this script to generate allure-report automatically.
)
echo.

exit /b %TEST_EXIT%
