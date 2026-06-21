---
name: page-api-test-generator
description: Generate comprehensive page-level API, permission, UI smoke, data-safety, HTML, JSON, and Allure reports for local prompt-app pages. Use when the user asks to test a page such as IndexView.html, AllApi.html, ImgCopy.html, or says to create interface/API tests, system tests, Allure reports, or reusable test code under 2606Test for a frontend page.
---

# Page API Test Generator

Use this skill to build the same kind of comprehensive test package created for `IndexView.html`: page-specific folder under `2606Test`, runnable CMD script, Node.js test runner, HTML/JSON reports, Allure raw results, generated Allure HTML report, and generated Allure single-file report.

## Core Rule

When the user asks to test a page, do not stop at advice. Inspect the page, inspect its API usage, inspect matching backend routes/middleware, generate the test package, run it, fix test-script bugs, and leave the user with a command they can run from cmd.

Example user requests:

- `帮我测试 AllApi 页面`
- `给 AllApi.html 做接口测试和 Allure 报告`
- `按照之前 IndexView 的方式给 ImgCopy 页面写测试`
- `帮我在 2606Test 下生成这个页面的系统测试代码`

## Folder Naming

Derive the test folder from the requested page:

- `IndexView.html` -> `2606Test/IndexView/` or keep existing `2606Test/IndexTest/` if already established by the project.
- `AllApi.html` -> `2606Test/AllApi/`
- `ImgCopy.html` -> `2606Test/ImgCopy/`
- `frontend/SomePage.html` -> `2606Test/SomePage/`

If the folder does not exist, create it. If it exists, reuse it and update test scripts/reports inside it. Do not delete old report history unless the user explicitly asks.

Recommended files in each page test folder:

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

1. Locate the page in `frontend/`.
2. Search the page and its imported scripts for API calls:

```cmd
rg -n "fetch\(|/api/|apiFetch|requestJson|XMLHttpRequest|saveImageToServer" frontend\<Page>.html frontend -g "*.js"
```

3. Search backend routes and auth middleware:

```cmd
rg -n "router\.(get|post|put|delete|patch)|app\.(get|post|put|delete|patch)|/api/" server server.js -g "*.js"
```

4. Read only the relevant route files and middleware. Identify:

- endpoint path
- method
- required token/auth
- role/permission checks
- required request body
- response shape
- destructive side effects
- data tables/settings touched
- file uploads/deletes

5. Build a coverage matrix before coding. Include read APIs, write APIs, permissions, negative inputs, data lifecycle, settings backup/restore, file upload cleanup, and UI smoke checks when possible.

## Test Runner Requirements

Use a Node.js CommonJS runner with built-in modules where possible:

- `fs`
- `path`
- `crypto`
- `child_process`

Use global `fetch` if the local Node version supports it. Keep the script runnable with:

```cmd
node <pagename>-test-runner.js
```

The runner must support environment overrides:

```cmd
set PAGE_TEST_BASE_URL=http://127.0.0.1:3000
set PAGE_TEST_USER=zrh006
set PAGE_TEST_PASSWORD=123456
set PAGE_TEST_ADMIN_USER=zrh
set PAGE_TEST_ADMIN_PASSWORD=zrh001
```

For project compatibility, also accept page-specific env names when useful, for example:

```cmd
set INDEX_TEST_BASE_URL=http://127.0.0.1:3000
```

Default accounts for this project:

- normal/edit-capable user: `zrh006 / 123456`
- admin: `zrh / zrh001`

Do not assume `role=user` means read-only. Inspect the returned `user.permissions`. In this project, a normal role may still have `edit_index`, `edit_card`, or `content_edit_mode`.

## Required Test Categories

Generate tests in these categories when the page uses matching functionality.

### Static

- page inline script syntax
- imported page helper JS syntax
- encoding check if the project has `npm.cmd run check:encoding`

If `npm.cmd` cannot be spawned from Node, mark as SKIP with a clear message instead of failing the whole run.

### Auth And Security

- valid login returns token and user
- wrong password returns 401
- no token returns 401 for protected APIs
- invalid token returns 401
- write endpoints reject accounts without required permissions
- destructive endpoints are not executed unless protected by synthetic data and cleanup
- file delete endpoints reject path traversal

### Read APIs

- list endpoints
- pagination
- limit handling
- search
- filter/tag/status/sort query parameters
- detail endpoints
- nonexistent IDs return expected 404/empty response
- response field contracts, including lightweight list mode if supported

### Write APIs

Only use synthetic data with a unique run prefix:

```text
__<page>_api_test_<timestamp>__
```

For create/update lifecycle:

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

Important: inspect the route before writing. Some routes store the complete body; others expect `{ value: ... }`. Do not add an extra wrapper unless the backend expects it.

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
- verify at least one core interaction, such as search/filter/view switch
- check desktop/mobile horizontal overflow
- capture browser console hard errors

If Playwright browser binaries are missing, mark UI tests SKIP and tell the user to run:

```cmd
npx playwright install chromium
```

## Data Safety Rules

These are hard rules.

- Never execute a successful full-table overwrite endpoint on real data.
- If an endpoint such as `POST /api/prompts` deletes/replaces a whole table, test only invalid payloads by default.
- Add a hard guard in code for known destructive endpoints:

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

- Before risky write tests, snapshot the affected data if practical.
- Use synthetic IDs/titles/tags with a unique run prefix.
- Cleanup synthetic rows in `finally`.
- Verify no synthetic rows remain after the run.
- Do not delete or restore user-created data unless the user explicitly asks.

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

The JSON report must include:

- summary
- all test results
- run ID
- base URL
- page path
- accounts without passwords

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
- `severity`: `critical` for security, `blocker` for failures, otherwise `normal`/`minor`
- `framework`: `custom-node-runner`
- `language`: `javascript`

If `allure-commandline` is missing, install or instruct:

```cmd
npm.cmd install --save-dev allure-commandline
```

Allure HTML generation requires Java 8+. On Windows, prefer Eclipse Temurin 17. If Java is installed but not in the current PATH, detect:

```text
C:\Program Files\Eclipse Adoptium\jdk-*-hotspot\bin\java.exe
```

Temporarily prepend the JDK `bin` directory to PATH in CMD scripts.

Generate both:

```cmd
allure generate allure-results --clean -o allure-report
allure generate allure-results --clean --single-file -o allure-report-single
```

Important opening behavior:

- `allure-report\index.html` should not be opened directly with `file://`; it may show `500 NetworkError when attempting to fetch resource`.
- Provide `open-allure-report.cmd` that runs:

```cmd
allure open allure-report -h 127.0.0.1 -p 0
```

- Also generate `allure-report-single\index.html` so the user can double-click a self-contained report.

## CMD Script Requirements

Create `run-<pagename>-tests.cmd`:

- set `EnableDelayedExpansion`
- cd to script directory
- print target/base URL/accounts
- run Node test runner
- preserve test exit code
- print latest HTML path
- print Allure results path
- generate `allure-report`
- generate `allure-report-single`
- use `call` when invoking `.bat` files from another batch file
- check report existence rather than trusting Allure bat exit code

Create `open-allure-report.cmd`:

- locate local `node_modules\allure-commandline\dist\bin\allure.bat`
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

## Implementation Checklist

Before final response:

1. Run `node --check <runner>`.
2. Ensure the local app is reachable.
3. Run the CMD test script.
4. Confirm final summary has no FAIL unless failures are real product defects.
5. Confirm `allure-results` has one `*-result.json` per test.
6. Confirm `allure-report\index.html` exists when Java/Allure are available.
7. Confirm `allure-report-single\index.html` exists when Java/Allure are available.
8. Confirm synthetic data cleanup:

```sql
SELECT COUNT(*) FROM <table> WHERE data LIKE '%<run-prefix>%';
```

9. Report exactly how to run the tests and how to open reports.

## Final Response Shape

Keep the final answer short and operational:

- list created/updated files
- show final pass/fail/skip count
- give cmd command to run next time
- give report paths
- mention any skips or environment requirements
- mention data cleanup status
