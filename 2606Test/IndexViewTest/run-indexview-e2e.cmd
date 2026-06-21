@echo off
setlocal EnableDelayedExpansion
cd /d "%~dp0..\.."

echo.
echo ========================================
echo IndexView.html Playwright E2E
echo ========================================
echo.

if "%INDEX_TEST_BASE_URL%"=="" (
  echo Target: http://127.0.0.1:3000
) else (
  echo Target: %INDEX_TEST_BASE_URL%
)
echo Admin user: %INDEX_TEST_ADMIN_USER%
echo Normal user: %INDEX_TEST_USER%
echo.

if not exist "node_modules\@playwright\test" (
  echo Missing @playwright/test. Run:
  echo npm.cmd install
  exit /b 1
)

npx playwright test -c "2606Test\IndexViewTest\e2e\playwright.config.js" %*
set TEST_EXIT=%ERRORLEVEL%

echo.
echo HTML report:
echo %CD%\2606Test\IndexViewTest\reports\e2e-html\index.html
echo.
echo Screenshots:
echo %CD%\2606Test\IndexViewTest\reports\e2e-evidence
echo.
echo Failure artifacts:
echo %CD%\2606Test\IndexViewTest\reports\e2e-artifacts
echo.

exit /b %TEST_EXIT%
