---
name: page-api-test-generator
description: Generate comprehensive page-level API, permission, UI smoke, data-safety, HTML, JSON, and Allure reports for local prompt-app pages. Use when the user asks to test a page such as IndexView.html, AllApi.html, ImgCopy.html, or says to create interface/API tests, system tests, Allure reports, or reusable test code under 2606Test for a frontend page.
---

# Page API Test Generator

Use this skill to build the same kind of comprehensive test package created for `IndexView.html`: a page-specific folder under `2606Test`, a runnable CMD script, a Node.js test runner, HTML/JSON reports, Allure raw results, generated Allure HTML report, and generated Allure single-file report.

## Core Behavior

When the user asks to test a page, implement the test package instead of only giving advice.

You must:

1. Inspect the target frontend page.
2. Discover all API calls used by that page and its related JS files.
3. Inspect matching backend routes and auth middleware.
4. Generate or update a page-specific folder under `2606Test`.
5. Generate test runner code, CMD launchers, README, HTML/JSON reports, and Allure reports.
6. Run the tests.
7. Fix test-script bugs.
8. Verify data cleanup.
9. Tell the user exactly how to run the test next time and how to open the reports.

Example user requests that should trigger this skill:

- "Test AllApi page"
- "Create API tests and Allure report for AllApi.html"
- "Use the same IndexView testing style for ImgCopy.html"
- "Generate system test code under 2606Test for this page"

## Folder Naming

Derive the test folder from the requested page:

- `IndexView.html` -> use existing `2606Test/IndexTest/` if this project already uses it; otherwise `2606Test/IndexView/`.
- `AllApi.html` -> `2606Test/AllApi/`.
- `ImgCopy.html` -> `2606Test/ImgCopy/`.
- `frontend/SomePage.html` -> `2606Test/SomePage/`.

If the folder does not exist, create it. If it already exists, reuse it and update the test scripts/reports inside it. Do not delete report history unless explicitly requested.

Recommended structure:

```text
2606Test/<PageName>/
  <pagename>-test-runner.js
  run-<pagename>-tests.cmd
  open-allure-report.cmd
  README.md
  results/
  allure-results/
  allure-report/
  allure-report-single/
```

## Discovery Workflow

Use fast search first:

```cmd
rg -n "fetch\(|/api/|apiFetch|requestJson|XMLHttpRequest|saveImageToServer" frontend\<Page>.html frontend -g "*.js"
rg -n "router\.(get|post|put|delete|patch)|app\.(get|post|put|delete|patch)|/api/" server server.js -g "*.js"
```

Then read only the relevant page files, JS helpers, route files, and middleware.

For each endpoint, identify:

- method and path
- token/auth requirements
- role/permission checks
- request body
- response shape
- destructive side effects
- database tables/settings touched
- file upload/delete behavior
- cleanup strategy

Build a coverage matrix before coding.

## Test Runner Requirements

Use a Node.js CommonJS runner, runnable with:

```cmd
node <pagename>-test-runner.js
```

Use built-in modules where possible:

- `fs`
- `path`
- `crypto`
- `child_process`

Use global `fetch` if available.

Support environment overrides:

```cmd
set PAGE_TEST_BASE_URL=http://127.0.0.1:3000
set PAGE_TEST_USER=zrh006
set PAGE_TEST_PASSWORD=123456
set PAGE_TEST_ADMIN_USER=zrh
set PAGE_TEST_ADMIN_PASSWORD=zrh001
```

Also accept page-specific env names when useful, for example:

```cmd
set INDEX_TEST_BASE_URL=http://127.0.0.1:3000
```

Default project accounts:

- normal/edit-capable user: `zrh006 / 123456`
- admin: `zrh / zrh001`

Do not assume `role=user` means read-only. Always inspect the returned `user.permissions`.

## Required Test Categories

### Static

- page inline script syntax
- imported helper JS syntax
- `npm.cmd run check:encoding` if available

If `npm.cmd` cannot be spawned from Node, mark the check as SKIP with a clear explanation.

### Auth And Security

- valid login returns token and user
- wrong password returns 401
- no token returns 401 for protected APIs
- invalid token returns 401
- write endpoints reject accounts without required permissions
- file delete endpoints reject path traversal
- destructive endpoints are not executed on real data

### Read APIs

- list endpoints
- pagination
- limit handling
- search
- filter/tag/status/sort query parameters
- detail endpoints
- nonexistent IDs return expected 404/empty response
- response field contracts

### Write APIs

Use synthetic data only. Prefix all synthetic data with:

```text
__<page>_api_test_<timestamp>__
```

For each supported lifecycle:

1. create synthetic item
2. read detail
3. update item
4. search/list confirms item
5. recycle/delete/restore if supported
6. hard delete if supported
7. verify item is gone
8. cleanup again in `finally`

### Settings APIs

For settings endpoints:

1. read original value
2. write modified value
3. read back and verify
4. restore original value in `finally`

Inspect the backend before writing. Some settings routes store the complete request body; others expect `{ value: ... }`. Do not add an extra wrapper unless the route expects it.

### Upload And File Delete APIs

Use a tiny 1x1 PNG data URL for upload tests. Delete uploaded files after testing. Validate missing/invalid body returns 400 and traversal paths return 400/403.

### Activity/Log APIs

If the page logs activities:

- missing fields return 400
- valid log write returns success
- recent list returns array

If there is no delete endpoint for logs, mention that test runs leave small audit records.

### UI Smoke

If Playwright is installed:

- login
- open target page
- verify key DOM containers render
- verify one core interaction such as search/filter/view switch
- check desktop/mobile horizontal overflow
- capture browser console hard errors

If Playwright browser binaries are missing, mark UI tests SKIP and tell the user:

```cmd
npx playwright install chromium
```

## Data Safety Rules

Hard rules:

- Never execute a successful full-table overwrite endpoint on real data.
- If an endpoint deletes/replaces a whole table, test only invalid payloads by default.
- Add a guard for known destructive endpoints.
- Snapshot affected data before risky write tests when practical.
- Use unique synthetic IDs/titles/tags.
- Cleanup synthetic rows in `finally`.
- Verify no synthetic rows remain after the run.
- Do not delete or restore user-created data unless explicitly requested.

Example guard:

```js
if (
  method === 'POST'
  && apiPath === '/api/prompts'
  && Array.isArray(options.body)
  && options.body.length > 0
  && process.env.PAGE_TEST_ALLOW_DESTRUCTIVE_WRITE !== '1'
) {
  throw new Error('Safety guard: destructive full-table write is disabled.');
}
```

## Report Requirements

Every run must write:

```text
results/<page>-test-result-YYYYMMDD-HHMMSS.json
results/<page>-test-result-YYYYMMDD-HHMMSS.html
results/<page>-test-result-latest.json
results/<page>-test-result-latest.html
allure-results/
```

The HTML report must show:

- total/pass/fail/skip
- suite/category
- account
- role
- test name
- target endpoint/UI element
- expected
- actual
- message
- expandable data JSON

The JSON report must include summary, run ID, base URL, page path, accounts without passwords, and all test results.

## Allure Requirements

Generate Allure raw results directly without requiring an Allure adapter.

For each test result, create:

```text
allure-results/<uuid>-result.json
allure-results/<uuid>-details.json
```

Also create:

```text
allure-results/environment.properties
allure-results/categories.json
allure-results/executor.json
```

Map statuses:

- PASS -> `passed`
- FAIL -> `failed`
- SKIP -> `skipped`

Use labels:

- `parentSuite`: page system test
- `suite`: category
- `subSuite`: account + role
- `severity`: `critical` for security, `blocker` for failures, otherwise `normal` or `minor`
- `framework`: `custom-node-runner`
- `language`: `javascript`

If `allure-commandline` is missing:

```cmd
npm.cmd install --save-dev allure-commandline
```

Allure HTML needs Java 8+. On Windows, prefer Eclipse Temurin 17. If Java is installed but not in PATH, detect:

```text
C:\Program Files\Eclipse Adoptium\jdk-*-hotspot\bin\java.exe
```

Generate both:

```cmd
allure generate allure-results --clean -o allure-report
allure generate allure-results --clean --single-file -o allure-report-single
```

Opening rules:

- Do not directly double-click `allure-report\index.html`; it may show `500 NetworkError when attempting to fetch resource`.
- Provide `open-allure-report.cmd` that runs Allure through a local web server.
- Also generate `allure-report-single\index.html` so the user can double-click a self-contained report.

## CMD Script Requirements

Create `run-<pagename>-tests.cmd`:

- `setlocal EnableDelayedExpansion`
- cd to script directory
- print target/base URL/accounts
- run Node test runner
- preserve the test exit code
- print latest HTML path
- print Allure results path
- generate `allure-report`
- generate `allure-report-single`
- use `call` when invoking `.bat` files from another batch file
- check report file existence instead of trusting Allure bat exit code

Create `open-allure-report.cmd`:

- locate `node_modules\allure-commandline\dist\bin\allure.bat`
- fallback to `node_modules\.bin\allure.cmd`
- fallback to global `allure`
- locate Java or Temurin install
- generate normal report if missing
- run `allure open`
- tell the user to keep the cmd window open

## README Requirements

Each page test folder must include a README describing:

- quick run command
- generated report paths
- Allure normal report opening method
- Allure single-file report path
- default accounts
- environment overrides
- coverage categories
- data safety notes
- Playwright browser install note

## Validation Checklist

Before final response:

1. Run `node --check <runner>`.
2. Ensure the local app is reachable.
3. Run the CMD test script.
4. Confirm final summary has no FAIL unless failures are real product defects.
5. Confirm `allure-results` has one `*-result.json` per test.
6. Confirm `allure-report\index.html` exists when Java/Allure are available.
7. Confirm `allure-report-single\index.html` exists when Java/Allure are available.
8. Confirm synthetic data cleanup.
9. Report exactly how to run the tests and how to open reports.

## Final Response Shape

Keep the final answer short:

- created/updated files
- final pass/fail/skip count
- command to run next time
- report paths
- skips or environment requirements
- data cleanup status
