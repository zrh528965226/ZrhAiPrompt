@echo off
setlocal EnableDelayedExpansion
cd /d "%~dp0"

echo.
echo ========================================
echo Ai.html API test runner
echo ========================================
echo.

if "%AI_TEST_BASE_URL%"=="" (
  echo Target: http://127.0.0.1:3000
) else (
  echo Target: %AI_TEST_BASE_URL%
)
echo.

node api\ai-api-test-runner.js
set TEST_EXIT=%ERRORLEVEL%

echo.
echo Latest API HTML report:
echo %~dp0reports\api-result-latest.html
echo.
echo Latest API JSON report:
echo %~dp0reports\api-result-latest.json
echo.

exit /b %TEST_EXIT%
