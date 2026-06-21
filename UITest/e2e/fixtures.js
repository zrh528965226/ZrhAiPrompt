'use strict';
// 自定义 fixture：提供一个“已登录(管理员) + 已 mock 外部 AI + 已落在 ImgCopy 页”的 page。
const base = require('@playwright/test');
const fs = require('fs');
const path = require('path');

function loadAuth() {
  return JSON.parse(fs.readFileSync(path.join(__dirname, '.auth.json'), 'utf8'));
}

// 拦截外部 AI 文本补全（解析/文案/标题都走 ai6800 base）
async function mockAi(page) {
  await page.route('https://mock.ai6800.local/**', async (route) => {
    const url = route.request().url();
    const content = '【E2E模拟】画面是一只在阳光下的橘色小猫，背景虚化，氛围温暖治愈。';
    if (url.includes('/v1/messages')) {
      // Claude 形态
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: [{ type: 'text', text: content }] }) });
    }
    // OpenAI 兼容 chat/completions 形态
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ choices: [{ message: { content } }] }) });
  });
}

const test = base.test.extend({
  imgcopyPage: async ({ page, context }, use) => {
    const auth = loadAuth();
    // 1) 会话 cookie（服务端页面门禁需要）
    await context.addCookies([{ name: 'zrh_session_token', value: auth.admin.token, url: auth.baseUrl }]);
    // 2) 前端登录态（客户端守卫），在任何页面脚本前注入
    await context.addInitScript((token) => {
      localStorage.setItem('auth_token', token);
      localStorage.setItem('auth_user', 'zrh');
      localStorage.setItem('auth_role', 'admin');
      localStorage.setItem('auth_permissions', JSON.stringify(['index.html', 'ImgCopy.html']));
    }, auth.admin.token);
    // 3) mock 外部 AI
    await mockAi(page);
    // 4) 收集未捕获的页面 JS 异常，供测试断言
    const pageErrors = [];
    page.on('pageerror', (e) => pageErrors.push(e.message));
    page.__errors = pageErrors;
    // 5) 打开 ImgCopy
    await page.goto('/ImgCopy.html', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => {});

    await use(page);
  },
});

module.exports = { test, expect: base.expect };
