'use strict';
const { test, expect } = require('../fixtures');

test.describe('AI 解析 → 文案（外部 AI 已 mock）', () => {
  test('选模型 → 开始解析 → 出结果卡与小红书文案', async ({ imgcopyPage: page }) => {
    await page.evaluate(() => window.openAiModal(0));
    await expect(page.locator('#moAiAnalyze')).toBeVisible();

    // 只保留一个走 ai6800 的模型，避免默认 deepseek 触发真实网络
    await page.locator('#aiClearAllModelsBtn').click();
    await page.locator('#aiModelChips .as-chip', { hasText: 'GPT-5.5' }).first().click();

    await page.locator('#aiSubmitBtn').click();

    // 结果卡出现并含 mock 内容
    const card = page.locator('#aiResultGrid .as-rcard').first();
    await expect(card).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#aiResultGrid')).toContainText('E2E模拟');

    // 小红书文案被填充
    await expect(page.locator('#aiCopywritingOutput')).toContainText('E2E模拟');

    // 解析成功后“用此生图”可用
    await expect(card.locator('.as-link')).toBeEnabled();
  });

  test('文案分段复制按钮存在且可点（标题/正文/标签/全部）', async ({ imgcopyPage: page }) => {
    await page.evaluate(() => window.openAiModal(0));
    await expect(page.locator('#moAiAnalyze')).toBeVisible();
    for (const id of ['#aiCopyTitleBtn', '#aiCopyBodyBtn', '#aiCopyTagsBtn', '#aiCopyCopywritingBtn']) {
      await expect(page.locator(id)).toBeVisible();
    }
    // 风格/字数分段控件
    expect(await page.locator('#aiCopyStyle .as-seg-btn').count()).toBe(5);
    expect(await page.locator('#aiCopyLen .as-seg-btn').count()).toBe(3);
  });
});
