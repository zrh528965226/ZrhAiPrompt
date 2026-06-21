@echo off
setlocal EnableDelayedExpansion
cd /d "%~dp0..\.."

echo.
echo ========================================
echo Ai.html Playwright E2E
echo ========================================
echo.

if "%AI_TEST_BASE_URL%"=="" (
  echo Target: http://127.0.0.1:3000
) else (
  echo Target: %AI_TEST_BASE_URL%
)
echo.

if not exist "node_modules\@playwright\test" (
  echo Missing @playwright/test. Run:
  echo npm.cmd install
  exit /b 1
)

npx playwright test -c "2606Test\Ai\e2e\playwright.config.js" %*
set TEST_EXIT=%ERRORLEVEL%

node "2606Test\Ai\tools\inject_e2e_chinese_summary.js"

echo.
echo HTML report:
echo %CD%\2606Test\Ai\reports\e2e-html\index.html
echo.
echo Screenshots:
echo %CD%\2606Test\Ai\reports\e2e-evidence
echo.
echo Failure artifacts:
echo %CD%\2606Test\Ai\reports\e2e-artifacts
echo.

exit /b %TEST_EXIT%
