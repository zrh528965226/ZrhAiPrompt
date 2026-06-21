'use strict';
const { test, expect } = require('../fixtures');

test.describe('ImgCopy 加载 / 布局 / 视觉回归', () => {
  test('落在 ImgCopy，hero 与工具栏可见，无未捕获 JS 异常', async ({ imgcopyPage: page }) => {
    expect(page.url()).toContain('/ImgCopy.html');
    await expect(page.locator('.workbench-hero')).toBeVisible();
    await expect(page.locator('#galleryToolbar')).toBeVisible();
    await expect(page.locator('.hd')).toBeVisible();
    expect(page.__errors, '页面不应抛未捕获异常: ' + page.__errors.join(' | ')).toEqual([]);
  });

  test('回归：弹窗默认隐藏（防 CSS 解析中断导致平铺）', async ({ imgcopyPage: page }) => {
    for (const id of ['#moHistory', '#moPromptManage', '#moEditCard']) {
      const disp = await page.locator(id).evaluate((el) => getComputedStyle(el).display);
      expect(disp, `${id} 默认应 display:none`).toBe('none');
    }
  });

  test('回归：AI 弹窗是固定浮层 + 模型药丸渲染', async ({ imgcopyPage: page }) => {
    await page.evaluate(() => window.openAiModal(0));
    const modal = page.locator('#moAiAnalyze');
    await expect(modal).toBeVisible();
    // .mo 关键浮层样式：position:fixed（mojibake 那次被破坏成 static → 整页平铺）
    expect(await modal.evaluate((el) => getComputedStyle(el).position)).toBe('fixed');
    // 占满视口宽度，说明是浮层而非行内平铺
    const box = await modal.boundingBox();
    const vp = page.viewportSize();
    expect(box.width).toBeGreaterThan(vp.width * 0.9);
    // 模型药丸渲染
    const chips = page.locator('#aiModelChips .as-chip');
    await expect(chips.first()).toBeVisible();
    expect(await chips.count()).toBeGreaterThanOrEqual(5);
  });

  test('搜索：按文案过滤画廊，可清空恢复', async ({ imgcopyPage: page }) => {
    await expect(page.locator('#gridContainer .img-card').first()).toBeVisible();
    const before = await page.locator('#gridContainer .img-card').count();
    expect(before).toBeGreaterThanOrEqual(1);

    await page.fill('#gallerySearchInput', 'KITTEN');
    await page.waitForTimeout(450); // 搜索有 180ms 防抖
    const after = await page.locator('#gridContainer .img-card').count();
    expect(after).toBeLessThan(before);
    expect(after).toBeGreaterThanOrEqual(1);

    await page.fill('#gallerySearchInput', '');
    await page.waitForTimeout(450);
    expect(await page.locator('#gridContainer .img-card').count()).toBe(before);
  });

  test('视觉快照：hero + 工具栏', async ({ imgcopyPage: page }) => {
    await expect(page.locator('.workbench-hero')).toHaveScreenshot('hero.png');
  });

  test('视觉快照：AI 工作台弹窗（屏蔽源图缩略图）', async ({ imgcopyPage: page }) => {
    await page.evaluate(() => window.openAiModal(0));
    await expect(page.locator('#moAiAnalyze')).toBeVisible();
    await expect(page.locator('.ai-studio')).toHaveScreenshot('ai-modal.png', {
      mask: [page.locator('#aiTargetImage')],
    });
  });
});
