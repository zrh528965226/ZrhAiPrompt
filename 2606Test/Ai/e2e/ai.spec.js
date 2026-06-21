const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');

const TEST_ROOT = path.resolve(__dirname, '..');
const EVIDENCE_DIR = path.join(TEST_ROOT, 'reports', 'e2e-evidence');
const TMP_DIR = path.join(TEST_ROOT, 'tmp');

const accounts = {
  admin: {
    username: process.env.AI_TEST_ADMIN_USER || process.env.INDEX_TEST_ADMIN_USER || 'zrh',
    password: process.env.AI_TEST_ADMIN_PASSWORD || process.env.INDEX_TEST_ADMIN_PASSWORD || 'zrh001'
  },
  user: {
    username: process.env.AI_TEST_USER || process.env.INDEX_TEST_USER || 'zrh006',
    password: process.env.AI_TEST_PASSWORD || process.env.INDEX_TEST_PASSWORD || '123456'
  }
};

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function safeName(name) {
  return name.replace(/[^a-z0-9_-]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase();
}

async function saveEvidence(page, name) {
  ensureDir(EVIDENCE_DIR);
  await page.screenshot({
    path: path.join(EVIDENCE_DIR, `${safeName(name)}.png`),
    fullPage: true
  });
}

async function loginAndOpenAi(page, role = 'admin') {
  const account = accounts[role];
  await page.goto('/login.html', { waitUntil: 'domcontentloaded' });
  await page.locator('#loginUsername').fill(account.username);
  await page.locator('#loginPassword').fill(account.password);
  await Promise.all([
    page.waitForURL(/(?:index|Ai)\.html/, { timeout: 15000 }).catch(() => null),
    page.locator('#loginForm button[type="submit"]').click()
  ]);
  await page.goto('/Ai.html', { waitUntil: 'commit' });
  await expect(page.locator('#modelList')).toBeVisible();
  await expect(page.locator('.model-check').first()).toBeVisible({ timeout: 15000 });
}

async function measureHorizontalOverflow(page) {
  return page.evaluate(() => ({
    innerWidth: window.innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    overflow:
      document.documentElement.scrollWidth > window.innerWidth + 1 ||
      document.body.scrollWidth > window.innerWidth + 1
  }));
}

async function uncheckAllModels(page) {
  const models = page.locator('.model-check');
  const count = await models.count();
  for (let i = 0; i < count; i += 1) {
    const model = models.nth(i);
    if (await model.isChecked()) {
      await model.uncheck({ force: true });
    }
  }
}

test.describe('Ai.html 页面 UI 自动化测试', () => {
  test('01 登录后打开 Ai.html，检查首屏控件、模型列表、桌面和移动端无横向溢出、浏览器无 console 错误', async ({ page }) => {
    const consoleErrors = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await loginAndOpenAi(page, 'admin');
    await expect(page.locator('#runBtn')).toBeVisible();
    await expect(page.locator('#userInput')).toBeVisible();
    await expect(page.locator('#outputBox')).toBeVisible();
    await expect(page.locator('.model-check')).not.toHaveCount(0);
    await expect(page.locator('#selectedModelsText')).toBeVisible();

    const desktop = await measureHorizontalOverflow(page);
    expect(desktop.overflow, JSON.stringify(desktop)).toBe(false);
    await saveEvidence(page, '01-首屏-桌面端');

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(400);
    const mobile = await measureHorizontalOverflow(page);
    expect(mobile.overflow, JSON.stringify(mobile)).toBe(false);
    await saveEvidence(page, '01-首屏-移动端');

    expect(consoleErrors).toEqual([]);
  });

  test('02 检查模型选择联动，并验证执行模式、会话模式、输出格式、temperature、maxTokens 可以修改', async ({ page }) => {
    await loginAndOpenAi(page, 'admin');

    await page.locator('.model-check[value="deepseek"]').uncheck();
    await expect(page.locator('#selectedModelsText')).not.toContainText(/DeepSeek/i);
    await page.locator('.model-check[value="minimax"]').check();
    await expect(page.locator('#selectedModelsText')).toContainText(/MiniMax/i);

    await page.locator('#runMode').selectOption('all');
    await page.locator('#conversationMode').selectOption('multi');
    await page.locator('#responseMode').selectOption('json');
    await page.locator('#temperature').fill('0.4');
    await page.locator('#maxTokens').fill('600');

    await expect(page.locator('#runMode')).toHaveValue('all');
    await expect(page.locator('#conversationMode')).toHaveValue('multi');
    await expect(page.locator('#responseMode')).toHaveValue('json');
    await saveEvidence(page, '02-模型选择和运行参数');
  });

  test('03 检查空输入和 DeepSeek API Key 为空时会被拦截，不会真实调用模型接口', async ({ page }) => {
    await loginAndOpenAi(page, 'admin');

    await page.locator('.model-check[value="deepseek"]').check();
    await page.locator('#userInput').fill('');
    await page.locator('#runBtn').click();
    await expect(page.locator('#logBox')).toContainText(/输入|内容|为空|empty/i);

    await page.locator('#userInput').fill('Please summarize this sentence.');
    await page.locator('#deepseekKey').fill('');
    await uncheckAllModels(page);
    await page.locator('.model-check[value="deepseek"]').check();
    await page.locator('#runBtn').click();
    await expect(page.locator('#logBox')).toContainText(/Key|未填|不能为空|missing/i);
    await saveEvidence(page, '03-输入和key校验');
  });

  test('04 检查文本附件上传、文件数量、内容预览、追加到输入框、覆盖输入框、清空附件', async ({ page }) => {
    ensureDir(TMP_DIR);
    const filePath = path.join(TMP_DIR, 'ai-e2e-sample.txt');
    fs.writeFileSync(filePath, 'Ai.html E2E attachment content\nsecond line', 'utf8');

    await loginAndOpenAi(page, 'admin');
    await page.locator('#fileInput').setInputFiles(filePath);
    await expect(page.locator('#fileStatusText')).toContainText(/1/);
    await page.locator('[data-preview="0"]').click();
    await expect(page.locator('#previewBox')).toContainText('Ai.html E2E attachment content');

    await page.locator('#appendParsedBtn').click();
    await expect(page.locator('#userInput')).toHaveValue(/Ai\.html E2E attachment content/);
    await page.locator('#userInput').fill('will be replaced');
    await page.locator('#replaceParsedBtn').click();
    await expect(page.locator('#userInput')).toHaveValue(/Ai\.html E2E attachment content/);

    await page.locator('#clearFilesBtn').click();
    await expect(page.locator('#fileStatusText')).toContainText(/0/);
    await saveEvidence(page, '04-文本附件上传解析');
  });

  test('05 检查输出内容可以导出 TXT、导出 HTML，并能打开导入博客弹窗且自动带入正文', async ({ page }) => {
    await loginAndOpenAi(page, 'admin');
    await page.evaluate(() => {
      document.getElementById('outputBox').textContent = 'Ai.html E2E output body';
    });

    const txtDownload = page.waitForEvent('download');
    await page.locator('#exportTxtBtn').click();
    const txt = await txtDownload;
    expect(txt.suggestedFilename()).toBe('ai_output.txt');

    const htmlDownload = page.waitForEvent('download');
    await page.locator('#exportHtmlBtn').click();
    const html = await htmlDownload;
    expect(html.suggestedFilename()).toBe('ai_output.html');

    await page.locator('#importBlogBtn').click();
    await expect(page.locator('#moImportBlog')).toHaveClass(/open/);
    await expect(page.locator('#edContentImportBlog')).toContainText('Ai.html E2E output body');
    await page.locator('#edTitleImportBlog').fill(`__ai_e2e_blog_${Date.now()}__`);
    await page.locator('#edTagsImportBlog').fill('ai-e2e,temp');
    await saveEvidence(page, '05-输出导出和导入博客');
  });

  test('06 检查 AI 日志月份筛选和刷新按钮可用，日志区域正常显示', async ({ page }) => {
    await loginAndOpenAi(page, 'admin');
    const now = new Date();
    const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    await page.locator('#aiLogMonth').fill(month);
    await page.locator('button[onclick="loadAiLogs()"]').click();
    await expect(page.locator('#aiLogContainer')).toBeVisible();
    await saveEvidence(page, '06-AI日志月份筛选');
  });
});
