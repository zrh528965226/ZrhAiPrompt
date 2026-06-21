const path = require('path');
const { defineConfig, devices } = require('@playwright/test');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const TEST_ROOT = path.resolve(__dirname, '..');

module.exports = defineConfig({
  testDir: __dirname,
  timeout: Number(process.env.INDEX_E2E_TIMEOUT_MS || 60000),
  expect: {
    timeout: Number(process.env.INDEX_E2E_EXPECT_MS || 8000)
  },
  fullyParallel: false,
  retries: Number(process.env.INDEX_E2E_RETRIES || 0),
  workers: Number(process.env.INDEX_E2E_WORKERS || 1),
  outputDir: path.join(TEST_ROOT, 'reports', 'e2e-artifacts'),
  reporter: [
    ['list'],
    ['html', { outputFolder: path.join(TEST_ROOT, 'reports', 'e2e-html'), open: 'never' }]
  ],
  use: {
    baseURL: process.env.INDEX_TEST_BASE_URL || 'http://127.0.0.1:3000',
    actionTimeout: Number(process.env.INDEX_E2E_ACTION_MS || 12000),
    navigationTimeout: Number(process.env.INDEX_E2E_NAVIGATION_MS || 30000),
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    trace: 'retain-on-failure'
  },
  projects: [
    {
      name: 'chromium-desktop',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 900 }
      }
    }
  ],
  metadata: {
    root: ROOT
  }
});
