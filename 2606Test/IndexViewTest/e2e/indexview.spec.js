const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');

const TEST_ROOT = path.resolve(__dirname, '..');
const EVIDENCE_DIR = path.join(TEST_ROOT, 'reports', 'e2e-evidence');

const accounts = {
  user: {
    username: process.env.INDEX_TEST_USER || 'zrh006',
    password: process.env.INDEX_TEST_PASSWORD || '123456'
  },
  admin: {
    username: process.env.INDEX_TEST_ADMIN_USER || 'zrh',
    password: process.env.INDEX_TEST_ADMIN_PASSWORD || 'zrh001'
  }
};

function ensureEvidenceDir() {
  fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
}

function safeName(name) {
  return name.replace(/[^a-z0-9_-]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase();
}

async function saveEvidence(page, name) {
  ensureEvidenceDir();
  await page.screenshot({
    path: path.join(EVIDENCE_DIR, `${safeName(name)}.png`),
    fullPage: true
  });
}

async function loginAndOpenIndex(page, role = 'admin') {
  const account = accounts[role];
  await page.goto('/login.html', { waitUntil: 'domcontentloaded' });
  await page.locator('#loginUsername').fill(account.username);
  await page.locator('#loginPassword').fill(account.password);
  await Promise.all([
    page.waitForURL(/(?:index|IndexView)\.html/, { timeout: 15000 }).catch(() => null),
    page.locator('#loginForm button[type="submit"]').click()
  ]);
  await page.goto('/IndexView.html', { waitUntil: 'commit' });
  await waitForCards(page);
}

async function waitForCards(page) {
  await expect(page.locator('#si')).toBeVisible();
  await expect(page.locator('.cd').first()).toBeVisible({ timeout: 15000 });
  await page.waitForFunction(() => document.querySelectorAll('.cd').length > 0);
}

async function measureHorizontalOverflow(page) {
  return page.evaluate(() => ({
    innerWidth: window.innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    overflow: document.documentElement.scrollWidth > window.innerWidth + 1 || document.body.scrollWidth > window.innerWidth + 1
  }));
}

async function cleanupPrompt(page, index) {
  if (!index) return;
  await page.evaluate(async (promptIndex) => {
    const token = localStorage.getItem('auth_token') || '';
    const headers = {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    };
    await fetch('/api/recycle-bin/prompts', {
      method: 'POST',
      headers,
      body: JSON.stringify({ indexes: [promptIndex] })
    }).catch(() => null);
    await fetch(`/api/recycle-bin/prompts/${promptIndex}`, {
      method: 'DELETE',
      headers
    }).catch(() => null);
  }, index);
}

test.describe('IndexView 功能测试', () => {
  test('登录后首屏、桌面和移动端布局可用', async ({ page }) => {
    const consoleErrors = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await loginAndOpenIndex(page, 'admin');
    await expect(page.locator('#wf .wf-col')).not.toHaveCount(0);
    await expect(page.locator('#pg')).toBeVisible();
    await saveEvidence(page, '01-indexview-smoke-desktop');

    const desktop = await measureHorizontalOverflow(page);
    expect(desktop.overflow, JSON.stringify(desktop)).toBe(false);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(400);
    const mobile = await measureHorizontalOverflow(page);
    expect(mobile.overflow, JSON.stringify(mobile)).toBe(false);
    await saveEvidence(page, '02-indexview-smoke-mobile');

    expect(consoleErrors).toEqual([]);
  });

  test('搜索关键词会刷新卡片列表', async ({ page }) => {
    await loginAndOpenIndex(page, 'admin');
    await page.locator('#si').fill('KFC');
    await page.waitForTimeout(900);

    const cardCount = await page.locator('.cd').count();
    expect(cardCount).toBeGreaterThan(0);
    await expect(page.locator('.cd').first()).toContainText(/KFC/i);
    await saveEvidence(page, '03-search-kfc');
  });

  test('标签筛选和视图切换可用', async ({ page }) => {
    await loginAndOpenIndex(page, 'admin');

    const selectedTag = await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('#tb .tbn'));
      const candidate = buttons.find((btn) => btn.textContent.trim() && !btn.classList.contains('a'));
      if (!candidate) return '';
      candidate.click();
      return candidate.textContent.trim();
    });
    expect(selectedTag).not.toBe('');
    await page.waitForTimeout(900);
    await expect(page.locator('#tb .tbn.a')).toContainText(selectedTag);
    await expect(page.locator('#wf')).toBeVisible();

    await page.locator('.view-btn[data-v="3"]').click();
    await expect(page.locator('#wf')).toHaveClass(/v3/);
    await saveEvidence(page, '04-tag-filter-and-view-mode');
  });

  test('卡片详情弹窗可以打开和关闭', async ({ page }) => {
    await loginAndOpenIndex(page, 'admin');
    await page.locator('.cd').first().click();

    await expect(page.locator('#mo')).toHaveClass(/open/);
    await expect(page.locator('#mContent')).toBeVisible();
    await saveEvidence(page, '05-detail-modal');

    await page.keyboard.press('Escape');
    await expect(page.locator('#mo')).not.toHaveClass(/open/);
  });

  test('管理员可以新增临时卡片并自动清理', async ({ page }) => {
    await loginAndOpenIndex(page, 'admin');
    const title = `__index_e2e_${Date.now()}__`;
    let createdIndex = 0;

    try {
      await page.evaluate(async () => {
        await window.openNewCard();
      });
      await expect(page.locator('#mo')).toHaveClass(/open/);
      await page.locator('#edTitle').fill(title);
      await page.locator('#edTags').fill('e2e-temp');
      await page.locator('#edCN').fill('IndexView E2E temporary prompt');
      await page.locator('#edEN').fill('IndexView E2E temporary prompt');
      createdIndex = await page.locator('#edIndex').inputValue().then((value) => Number(value));
      await page.locator('#mContent .save-btn').first().click();
      await expect(page.locator('#mo')).not.toHaveClass(/open/);

      await page.locator('#si').fill(title);
      await page.waitForTimeout(900);
      await expect(page.locator('.cd').first()).toContainText(title);
      await saveEvidence(page, '06-admin-create-temp-card');
    } finally {
      await cleanupPrompt(page, createdIndex);
    }
  });
});
