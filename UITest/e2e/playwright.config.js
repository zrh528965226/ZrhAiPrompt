'use strict';
const { defineConfig } = require('@playwright/test');
const path = require('path');
const os = require('os');

// 固定端口 + 临时数据库（隔离，不碰 database.sqlite）
const PORT = 39817;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const DB_PATH = path.join(os.tmpdir(), `zrh_e2e_${Date.now()}.sqlite`);
const PROJECT_ROOT = path.resolve(__dirname, '..', '..');

// 暴露给 global-setup / global-teardown / fixtures
process.env.E2E_BASE_URL = BASE_URL;
process.env.E2E_DB_PATH = DB_PATH;

module.exports = defineConfig({
  testDir: path.join(__dirname, 'tests'),
  outputDir: path.join(__dirname, 'test-results'),
  fullyParallel: false,
  workers: 1, // 串行：单服务器单库，保证快照/状态稳定
  timeout: 40000,
  expect: {
    timeout: 10000,
    toHaveScreenshot: { maxDiffPixelRatio: 0.02, animations: 'disabled', caret: 'hide' },
  },
  reporter: [['list']],
  globalSetup: path.join(__dirname, 'global-setup.js'),
  globalTeardown: path.join(__dirname, 'global-teardown.js'),
  use: {
    baseURL: BASE_URL,
    channel: 'chrome', // 用系统 Chrome，免下载内置 chromium
    headless: true,
    viewport: { width: 1440, height: 900 },
    ignoreHTTPSErrors: true,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node server.js',
    cwd: PROJECT_ROOT,
    env: Object.assign({}, process.env, { PORT: String(PORT), DB_PATH, NODE_ENV: 'test' }),
    url: `${BASE_URL}/login.html`, // 公开页，返回 200 即视为就绪
    reuseExistingServer: false,
    timeout: 30000,
  },
});
